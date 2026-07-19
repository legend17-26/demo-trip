/**
 * TripPlanner - User Profile Storage Module
 * Path: js/profile.js
 */

document.addEventListener('DOMContentLoaded', () => {
    loadUserProfileData();
});

/**
 * Grabs settings profile states out from browser LocalStorage or loads default seeds
 */
function loadUserProfileData() {
    // Attempt to pull user profile from storage fallback on system defaults
    const savedName = localStorage.getItem('tp_user_name') || "Alex Mercer";
    const savedUsername = localStorage.getItem('tp_user_username') || "alex_travels";
    const savedEmail = localStorage.getItem('tp_user_email') || "alex@example.com";
    const savedPace = localStorage.getItem('tp_user_pace') || "moderate";

    // 1. Populate Input fields inside form layout stack
    document.getElementById('profile-name').value = savedName;
    document.getElementById('profile-username').value = savedUsername;
    document.getElementById('profile-email').value = savedEmail;
    document.getElementById('profile-pace').value = savedPace;

    // 2. Synchronize visual context labels displayed around page layouts
    updateVisualProfileElements(savedName, savedUsername);
}

/**
 * Handles form interception execution saving values down into LocalStorage memory indices
 */
function saveProfileChanges(event) {
    event.preventDefault();

    const updatedName = document.getElementById('profile-name').value.trim();
    const updatedUsername = document.getElementById('profile-username').value.trim();
    const updatedEmail = document.getElementById('profile-email').value.trim();
    const updatedPace = document.getElementById('profile-pace').value;

    // Set configuration variables into browser memory channels
    localStorage.setItem('tp_user_name', updatedName);
    localStorage.setItem('tp_user_username', updatedUsername.startsWith('@') ? updatedUsername : '@' + updatedUsername);
    localStorage.setItem('tp_user_email', updatedEmail);
    localStorage.setItem('tp_user_pace', updatedPace);

    // Refresh display layout indicators
    updateVisualProfileElements(updatedName, updatedUsername);

    alert("✨ Profile configurations synchronized successfully!");
}

/**
 * Small UI pipeline utility standardizing sync steps over top headers and card bodies
 */
function updateVisualProfileElements(name, username) {
    const cleanUsername = username.startsWith('@') ? username : '@' + username;
    
    document.getElementById('card-display-name').textContent = name;
    document.getElementById('card-display-username').textContent = cleanUsername;
    
    // Set a short personalized snippet up in the navigation header bar slot
    const absoluteFirstName = name.split(' ')[0];
    document.getElementById('nav-user-greeting').textContent = `Hello, ${absoluteFirstName}! 👋`;
}