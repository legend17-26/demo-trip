/**
 * TripPlanner - Client Authentication & Security State Module
 * Path: js/auth.js
 */

/**
 * Operates horizontal panel sliding animations toggling views smoothly
 * @param {String} activeTargetMode - Must evaluate to either 'login' or 'signup'
 */
function setAuthViewMode(activeTargetMode) {
    const cardContainer = document.getElementById('auth-card-frame');
    const loginTabTrigger = document.getElementById('trigger-login');
    const signupTabTrigger = document.getElementById('trigger-signup');

    if (!cardContainer || !loginTabTrigger || !signupTabTrigger) return;

    if (activeTargetMode === 'signup') {
        cardContainer.classList.add('container-signup-active');
        signupTabTrigger.classList.add('active');
        loginTabTrigger.classList.remove('active');
    } else {
        cardContainer.classList.remove('container-signup-active');
        loginTabTrigger.classList.add('active');
        signupTabTrigger.classList.remove('active');
    }
}

/**
 * Handles Account Registration Pipeline Operations
 */
function executeUserRegistration(event) {
    event.preventDefault();

    const clientName = document.getElementById('signup-name').value.trim();
    const clientEmail = document.getElementById('signup-email').value.trim().toLowerCase();
    const clientPassword = document.getElementById('signup-password').value;

    if (!clientName || !clientEmail || !clientPassword) {
        alert("Please complete all registration metrics.");
        return;
    }

    // Capture registration credentials inside persistent LocalStorage layers
    localStorage.setItem('tp_registered_email', clientEmail);
    localStorage.setItem('tp_registered_password', clientPassword);
    
    // Auto-prime demographic info slots inside profile.js runtime registries
    localStorage.setItem('tp_user_name', clientName);
    localStorage.setItem('tp_user_username', clientName.toLowerCase().replace(/\s+/g, '_'));
    localStorage.setItem('tp_user_email', clientEmail);

    alert("✨ Registration success! Your profile has been generated securely.");
    
    // Bounce user straight back to the sign in interface lane
    setAuthViewMode('login');
}

/**
 * Handles Account Sign In State Processing Verification
 */
function executeUserLogin(event) {
    event.preventDefault();

    const inputEmail = document.getElementById('login-email').value.trim().toLowerCase();
    const inputPassword = document.getElementById('login-password').value;

    // Pull current system database registry values out from browser memory blocks
    const systemSavedEmail = localStorage.getItem('tp_registered_email');
    const systemSavedPassword = localStorage.getItem('tp_registered_password');

    // Simple authentication verification matrix routing pattern
    if (systemSavedEmail === null) {
        alert("❌ No account found with this email. Please click Register to sign up first!");
        return;
    }

    if (inputEmail === systemSavedEmail && inputPassword === systemSavedPassword) {
        alert("🔓 Access granted! Welcome back to your dashboard.");
        
        // Pass session authorization flags down into workspace view routes
        localStorage.setItem('tp_session_active', 'true');
        
        // Redirect user directly out to their custom interactive travel map or planner view
        window.location.href = "profile.html";
    } else {
        alert("❌ Authentication mismatch. Verification criteria returned an invalid validation match.");
    }
}
