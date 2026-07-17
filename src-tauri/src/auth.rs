use chrono::Utc;

use crate::db::Database;
use crate::models::{AuthState, AuthUser};

pub fn get_auth_state(db: &Database) -> Result<AuthState, String> {
    let onboarding_complete = db
        .get_preference("onboarding_complete")?
        .map(|value| value == "true")
        .unwrap_or(false);

    let user = if onboarding_complete {
        Some(AuthUser {
            id: "guest".into(),
            display_name: db
                .get_preference("guest_display_name")?
                .unwrap_or_else(|| "Guest".into()),
            created_at: Utc::now().to_rfc3339(),
        })
    } else {
        None
    };

    Ok(AuthState {
        onboarding_complete,
        mode: "guest".into(),
        user,
    })
}

pub fn complete_onboarding(db: &Database) -> Result<AuthState, String> {
    db.set_preference("onboarding_complete", "true")?;
    if db.get_preference("guest_display_name")?.is_none() {
        db.set_preference("guest_display_name", "Guest")?;
    }
    get_auth_state(db)
}
