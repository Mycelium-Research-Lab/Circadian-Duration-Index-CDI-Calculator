// Purpose:         Load and evaluate JSON random forest, boosting, and logistic models.
// Requirement IDs: REQ-GOLDEN
// Invariants:      Only the three documented model types are accepted. Tree walks are step-bounded.
// Failure Modes:   Missing fields, cyclic trees, or bad feature indexes fail closed or stop the walk.
//! Pure-Rust JSON loader/evaluator for models exported by `ml/train_classifier.py`.

use serde::{Deserialize, Serialize};

use crate::domain::DomainError;

use super::features::CircadianFeatures;

#[derive(Clone, Debug, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct TreeTable {
    #[serde(alias = "children_left")]
    pub children_left: Vec<i32>,
    #[serde(alias = "children_right")]
    pub children_right: Vec<i32>,
    pub feature: Vec<i32>,
    pub threshold: Vec<f64>,
    pub value: serde_json::Value,
}

#[derive(Clone, Debug, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct SupervisedModel {
    #[serde(alias = "type")]
    pub model_type: String,
    pub classes: Vec<String>,
    pub feature_names: Vec<String>,
    #[serde(default)]
    pub trees: Vec<TreeTable>,
    #[serde(default)]
    pub estimators: Vec<serde_json::Value>,
    #[serde(default)]
    pub learning_rate: Option<f64>,
    #[serde(alias = "learning_rate")]
    #[serde(default)]
    pub learning_rate_snake: Option<f64>,
    #[serde(default)]
    pub init_score: Option<Vec<f64>>,
    #[serde(alias = "init_score")]
    #[serde(default)]
    pub init_score_snake: Option<Vec<f64>>,
    #[serde(default)]
    pub coef: Option<serde_json::Value>,
    #[serde(default)]
    pub intercept: Option<serde_json::Value>,
    #[serde(flatten)]
    pub extra: serde_json::Map<String, serde_json::Value>,
}

#[derive(Clone, Debug, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ClassProbability {
    pub class: String,
    pub probability: f64,
}

#[derive(Clone, Debug, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct SupervisedInference {
    pub label: String,
    pub confidence: f64,
    pub probabilities: Vec<ClassProbability>,
    pub source: String,
    pub model_type: String,
    pub disclaimer: String,
}

fn assert_model_shape(model: &SupervisedModel) -> Result<String, DomainError> {
    let allowed = ["random_forest", "gradient_boosting", "logistic_regression"];
    if !allowed.contains(&model.model_type.as_str()) {
        return Err(DomainError::SupervisedModel(format!(
            "Unsupported modelType \"{}\". Expected one of: {}.",
            model.model_type,
            allowed.join(", ")
        )));
    }
    if model.classes.is_empty() {
        return Err(DomainError::SupervisedModel(
            "Supervised model JSON must include a non-empty classes array.".into(),
        ));
    }
    if model.feature_names.is_empty() {
        return Err(DomainError::SupervisedModel(
            "Supervised model JSON must include featureNames.".into(),
        ));
    }
    Ok(model.model_type.clone())
}

pub fn load_supervised_model(json: &serde_json::Value) -> Result<SupervisedModel, DomainError> {
    if !json.is_object() {
        return Err(DomainError::SupervisedModel(
            "Supervised model JSON must be an object.".into(),
        ));
    }
    let mut model: SupervisedModel = serde_json::from_value(json.clone())
        .map_err(|e| DomainError::SupervisedModel(format!("Supervised model JSON must be an object. {e}")))?;
    if model.model_type.is_empty() {
        if let Some(t) = json.get("type").and_then(|v| v.as_str()) {
            model.model_type = t.to_string();
        } else {
            return Err(DomainError::SupervisedModel(
                "Supervised model JSON is missing modelType.".into(),
            ));
        }
    }
    assert_model_shape(&model)?;
    Ok(model)
}

fn leaf_counts(values: &serde_json::Value, node: usize) -> Vec<f64> {
    let leaf = values.get(node).cloned().unwrap_or(serde_json::Value::Null);
    match leaf {
        serde_json::Value::Array(arr) => {
            if arr.first().map(serde_json::Value::is_array).unwrap_or(false) {
                arr[0]
                    .as_array()
                    .map(|inner| inner.iter().filter_map(|x| x.as_f64()).collect())
                    .unwrap_or_default()
            } else {
                arr.iter().filter_map(|x| x.as_f64()).collect()
            }
        }
        serde_json::Value::Number(n) => vec![n.as_f64().unwrap_or(0.0)],
        _ => Vec::new(),
    }
}

fn walk_tree_node(tree: &TreeTable, x: &[f64]) -> usize {
    let mut node: i32 = 0;
    let left = &tree.children_left;
    let right = &tree.children_right;
    let max_steps = left.len();
    for _ in 0..max_steps {
        if node < 0 {
            break;
        }
        let idx = node as usize;
        if idx >= left.len() || idx >= right.len() || idx >= tree.feature.len() || idx >= tree.threshold.len() {
            break;
        }
        if left[idx] == -1 || right[idx] == -1 {
            break;
        }
        let feature = tree.feature[idx];
        if feature < 0 {
            break;
        }
        let feature_idx = feature as usize;
        if feature_idx >= x.len() {
            break;
        }
        node = if x[feature_idx] <= tree.threshold[idx] {
            left[idx]
        } else {
            right[idx]
        };
    }
    node.max(0) as usize
}

fn tree_predict_proba(tree: &TreeTable, x: &[f64], n_classes: usize) -> Vec<f64> {
    let counts = leaf_counts(&tree.value, walk_tree_node(tree, x));
    let total: f64 = counts.iter().sum::<f64>().max(1.0);
    let mut proba = vec![0.0; n_classes];
    for (c, p) in proba.iter_mut().enumerate().take(n_classes.min(counts.len())) {
        *p = counts[c] / total;
    }
    proba
}

fn mean_proba(all: &[Vec<f64>], n_classes: usize) -> Vec<f64> {
    let mut acc = vec![0.0; n_classes];
    for p in all {
        for (c, slot) in acc.iter_mut().enumerate() {
            *slot += p.get(c).copied().unwrap_or(0.0);
        }
    }
    let n = all.len().max(1) as f64;
    acc.into_iter().map(|v| v / n).collect()
}

fn softmax(logits: &[f64]) -> Vec<f64> {
    let max = logits.iter().copied().fold(f64::NEG_INFINITY, f64::max);
    let exps: Vec<f64> = logits.iter().map(|z| (z - max).exp()).collect();
    let s: f64 = exps.iter().sum::<f64>().max(1e-300);
    exps.into_iter().map(|e| e / s).collect()
}

fn feature_value(features: &CircadianFeatures, name: &str) -> f64 {
    match name {
        "cdi" => features.cdi.unwrap_or(0.0),
        "acrophaseHours" => features.acrophase_hours,
        "resultantLengthR" => features.resultant_length_r,
        "interdailyStability" => features.interdaily_stability.unwrap_or(0.0),
        "intradailyVariability" => features.intradaily_variability,
        "bimodalityScore" => features.bimodality_score,
        "peakCount" => features.peak_count,
        "autocorrelationPeak" => features.autocorrelation_peak,
        "detectedPeriodHours" => features.detected_period_hours,
        "lowActivityNoiseRatio" => features.low_activity_noise_ratio,
        _ => 0.0,
    }
}

fn vector_from_features(feature_names: &[String], features: &CircadianFeatures) -> Vec<f64> {
    feature_names.iter().map(|name| feature_value(features, name)).collect()
}

fn argmax(arr: &[f64]) -> usize {
    let mut best = 0usize;
    for (i, v) in arr.iter().enumerate().skip(1) {
        if *v > arr[best] {
            best = i;
        }
    }
    best
}

fn regression_leaf_value(tree: &TreeTable, x: &[f64]) -> f64 {
    let leaf = tree
        .value
        .get(walk_tree_node(tree, x))
        .cloned()
        .unwrap_or(serde_json::Value::Null);
    match leaf {
        serde_json::Value::Number(n) => n.as_f64().unwrap_or(0.0),
        serde_json::Value::Array(arr) => {
            if let Some(serde_json::Value::Number(n)) = arr.first() {
                n.as_f64().unwrap_or(0.0)
            } else if let Some(serde_json::Value::Array(inner)) = arr.first() {
                inner.first().and_then(|v| v.as_f64()).unwrap_or(0.0)
            } else {
                0.0
            }
        }
        _ => 0.0,
    }
}

fn parse_coef_row(value: &serde_json::Value) -> Vec<f64> {
    match value {
        serde_json::Value::Array(arr) => {
            if arr.first().map(serde_json::Value::is_number).unwrap_or(false) {
                arr.iter().filter_map(|x| x.as_f64()).collect()
            } else {
                Vec::new()
            }
        }
        _ => Vec::new(),
    }
}

fn intercept_scalar(intercept: &serde_json::Value) -> f64 {
    match intercept {
        serde_json::Value::Array(arr) => arr.first().and_then(|v| v.as_f64()).unwrap_or(0.0),
        serde_json::Value::Number(n) => n.as_f64().unwrap_or(0.0),
        _ => 0.0,
    }
}

fn binary_logit(weights: &[f64], bias: f64, x: &[f64]) -> Vec<f64> {
    let mut z = bias;
    for (j, wj) in weights.iter().enumerate() {
        z += wj * x.get(j).copied().unwrap_or(0.0);
    }
    let p1 = 1.0 / (1.0 + (-z).exp());
    vec![1.0 - p1, p1]
}

fn logistic_binary(coef: &serde_json::Value, intercept: &serde_json::Value, x: &[f64]) -> Vec<f64> {
    let w = if coef
        .as_array()
        .is_some_and(|a| a.first().map(serde_json::Value::is_array).unwrap_or(false))
    {
        coef.as_array()
            .and_then(|rows| rows.first())
            .map(parse_coef_row)
            .unwrap_or_default()
    } else {
        parse_coef_row(coef)
    };
    binary_logit(&w, intercept_scalar(intercept), x)
}

fn logistic_multiclass(
    coef: &serde_json::Value,
    intercept: &serde_json::Value,
    x: &[f64],
    n_classes: usize,
) -> Vec<f64> {
    let intercepts: Vec<f64> = match intercept {
        serde_json::Value::Array(arr) => arr.iter().filter_map(|v| v.as_f64()).collect(),
        serde_json::Value::Number(n) => vec![n.as_f64().unwrap_or(0.0)],
        _ => vec![0.0; n_classes],
    };
    let coef_rows = coef.as_array().cloned().unwrap_or_default();
    let logits: Vec<f64> = intercepts
        .iter()
        .enumerate()
        .map(|(c, b)| {
            let mut z = *b;
            let w = coef_rows.get(c).map(parse_coef_row).unwrap_or_default();
            for (j, wj) in w.iter().enumerate() {
                z += wj * x.get(j).copied().unwrap_or(0.0);
            }
            z
        })
        .collect();
    softmax(&logits)
}

fn infer_logistic(model: &SupervisedModel, x: &[f64], n_classes: usize) -> Result<Vec<f64>, DomainError> {
    let coef = model
        .coef
        .as_ref()
        .ok_or_else(|| DomainError::SupervisedModel("logistic_regression model is missing coef.".into()))?;
    let intercept = model
        .intercept
        .as_ref()
        .ok_or_else(|| DomainError::SupervisedModel("logistic_regression model is missing intercept.".into()))?;
    let binary_1d = n_classes == 2
        && coef
            .as_array()
            .is_some_and(|a| a.first().map(serde_json::Value::is_number).unwrap_or(false));
    if binary_1d || (n_classes == 2 && coef.as_array().is_some_and(|a| !a.is_empty() && a[0].is_number())) {
        return Ok(logistic_binary(coef, intercept, x));
    }
    Ok(logistic_multiclass(coef, intercept, x, n_classes))
}

fn infer_forest(model: &SupervisedModel, x: &[f64], n_classes: usize) -> Result<Vec<f64>, DomainError> {
    if model.trees.is_empty() {
        return Err(DomainError::SupervisedModel("Random forest model has no trees.".into()));
    }
    let all: Vec<Vec<f64>> = model
        .trees
        .iter()
        .map(|tree| tree_predict_proba(tree, x, n_classes))
        .collect();
    Ok(mean_proba(&all, n_classes))
}

fn boosting_estimators(model: &SupervisedModel) -> Vec<serde_json::Value> {
    if !model.estimators.is_empty() {
        model.estimators.clone()
    } else {
        model
            .trees
            .iter()
            .map(|t| serde_json::to_value(t).unwrap_or(serde_json::Value::Null))
            .collect()
    }
}

fn infer_boosting(model: &SupervisedModel, x: &[f64], n_classes: usize) -> Result<Vec<f64>, DomainError> {
    let estimators = boosting_estimators(model);
    if estimators.is_empty() {
        return Err(DomainError::SupervisedModel(
            "Gradient boosting model has no estimators.".into(),
        ));
    }
    let learning_rate = model.learning_rate.or(model.learning_rate_snake).unwrap_or(0.1);
    let mut raw = model
        .init_score
        .clone()
        .or(model.init_score_snake.clone())
        .unwrap_or_else(|| vec![0.0; n_classes]);
    if raw.len() < n_classes {
        raw.resize(n_classes, 0.0);
    }
    for round in &estimators {
        let per_class: Vec<TreeTable> = if let Some(arr) = round.as_array() {
            arr.iter()
                .filter_map(|v| serde_json::from_value::<TreeTable>(v.clone()).ok())
                .collect()
        } else {
            serde_json::from_value::<TreeTable>(round.clone())
                .ok()
                .into_iter()
                .collect()
        };
        for (c, tree) in per_class.iter().enumerate().take(n_classes) {
            raw[c] += learning_rate * regression_leaf_value(tree, x);
        }
    }
    Ok(softmax(&raw))
}

fn inference_from_proba(model: &SupervisedModel, proba: &[f64]) -> SupervisedInference {
    let index = argmax(proba);
    SupervisedInference {
        label: model.classes.get(index).cloned().unwrap_or_default(),
        confidence: proba.get(index).copied().unwrap_or(0.0),
        probabilities: model
            .classes
            .iter()
            .enumerate()
            .map(|(i, cls)| ClassProbability {
                class: cls.clone(),
                probability: proba.get(i).copied().unwrap_or(0.0),
            })
            .collect(),
        source: "supervised-json".into(),
        model_type: model.model_type.clone(),
        disclaimer: "Prediction from a user-loaded supervised model trained on labeled lab cohorts. Validity depends on that training set — not a clinical diagnosis.".into(),
    }
}

pub fn infer_supervised(
    model: &SupervisedModel,
    features: &CircadianFeatures,
) -> Result<SupervisedInference, DomainError> {
    let x = vector_from_features(&model.feature_names, features);
    let n_classes = model.classes.len();
    let proba = match model.model_type.as_str() {
        "logistic_regression" => infer_logistic(model, &x, n_classes)?,
        "random_forest" => infer_forest(model, &x, n_classes)?,
        "gradient_boosting" => infer_boosting(model, &x, n_classes)?,
        other => {
            return Err(DomainError::SupervisedModel(format!(
                "Unsupported modelType \"{other}\"."
            )));
        }
    };
    Ok(inference_from_proba(model, &proba))
}
