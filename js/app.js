// Application Entry Point Controller
document.addEventListener('DOMContentLoaded', () => {
    console.log("TripPlanner application core modules initialized successfully.");
});

// Primary Search Routing Strategy
function handleSearch() {
    const inputElement = document.getElementById('destination-search');
    const locationQuery = inputElement.value.trim();
    
    if (locationQuery) {
        // Direct route user to Search/AI planner file along with state queries
        window.location.href = `search.html?query=${encodeURIComponent(locationQuery)}`;
    } else {
        inputElement.style.border = "1px solid var(--accent)";
        setTimeout(() => inputElement.style.border = "none", 1500);
    }
}