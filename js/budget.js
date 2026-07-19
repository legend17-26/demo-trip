// Static architectural color code theme matrix allocations
const colorPalette = {
    hotel: '#2563EB',     // Primary
    flight: '#38BDF8',    // Secondary
    food: '#F97316',      // Accent
    transport: '#A855F7', // Local Purple
    shopping: '#EC4899',  // Retail Pink
    extra: '#64748b'      // Base Slates
};

document.addEventListener('DOMContentLoaded', () => {
    // Perform initialization pipeline sequence rendering tracking states
    calculateFinancials();
});

function calculateFinancials() {
    // Read atomic raw tracking configurations directly from interface
    const totalLimit = Math.max(0, parseFloat(document.getElementById('input-limit').value) || 0);
    
    const expenses = {
        hotel: Math.max(0, parseFloat(document.getElementById('exp-hotel').value) || 0),
        flight: Math.max(0, parseFloat(document.getElementById('exp-flight').value) || 0),
        food: Math.max(0, parseFloat(document.getElementById('exp-food').value) || 0),
        transport: Math.max(0, parseFloat(document.getElementById('exp-transport').value) || 0),
        shopping: Math.max(0, parseFloat(document.getElementById('exp-shopping').value) || 0),
        extra: Math.max(0, parseFloat(document.getElementById('exp-extra').value) || 0)
    };

    // Calculate absolute summary aggregates
    const totalSpent = Object.values(expenses).reduce((a, b) => a + b, 0);
    const netRemaining = totalLimit - totalSpent;

    // Direct interface state text manipulation mutations
    document.getElementById('val-total').innerText = formatCurrency(totalLimit);
    document.getElementById('val-spent').innerText = formatCurrency(totalSpent);
    
    const remainingValElement = document.getElementById('val-remaining');
    const remainingContainer = document.getElementById('remaining-container');
    
    remainingValElement.innerText = formatCurrency(netRemaining);

    // Overdraft state warning trigger logic modifications
    if (netRemaining < 0) {
        remainingContainer.style.backgroundColor = '#fef2f2';
        remainingContainer.style.borderColor = '#fca5a5';
        remainingValElement.style.color = '#dc2626';
    } else {
        remainingContainer.style.backgroundColor = '#f0fdf4';
        remainingContainer.style.borderColor = '#bbf7d0';
        remainingValElement.style.color = '#16a34a';
    }

    // Pass data layer variables directly out to vector compilation loops
    renderPieChart(expenses, totalSpent);
}

function formatCurrency(value) {
    // Clean string conversion execution matching targeted user view standards
    return (value < 0 ? '-' : '') + '$' + Math.abs(value).toLocaleString(undefined, { minimumFractionDigits: 0, maximumFractionDigits: 0 });
}

function renderPieChart(expenses, totalSpent) {
    const svgElement = document.getElementById('pie-svg');
    const legendElement = document.getElementById('chart-legend');
    
    // Completely clear existing node paths to safely re-render active tracking values
    svgElement.innerHTML = '';
    legendElement.innerHTML = '';

    if (totalSpent === 0) {
        // Render fallback gray base circle if all input values evaluate to zero
        svgElement.innerHTML = `<circle cx="21" cy="21" r="15.915" fill="none" stroke="#e2e8f0" stroke-width="4.2"></circle>`;
        return;
    }

    let runningOffset = 0;

    // Map through object records converting coordinates into mathematical radial stroke offsets
    Object.entries(expenses).forEach(([key, val]) => {
        if (val <= 0) return;

        const percentage = (val / totalSpent) * 100;
        
        /* 
           SVG Circumference mapping base logic rules for radius 15.91549:
           $2 \times \pi \times 15.91549 \approx 100$ 
           This maps stroke-dasharray directly onto 1:1 percentage units cleanly.
        */
        const strokeDashArray = `${percentage} ${100 - percentage}`;
        const strokeDashOffset = 100 - runningOffset;

        // Render dynamic mathematical arc path element node
        const circleSegment = document.createElementNS("http://www.w3.org/2000/svg", "circle");
        circleSegment.setAttribute("cx", "21");
        circleSegment.setAttribute("cy", "21");
        circleSegment.setAttribute("r", "15.91549430918954");
        circleSegment.setAttribute("fill", "none");
        circleSegment.setAttribute("stroke", colorPalette[key]);
        circleSegment.setAttribute("stroke-width", "5");
        circleSegment.setAttribute("stroke-dasharray", strokeDashArray);
        circleSegment.setAttribute("stroke-dashoffset", strokeDashOffset.toString());
        
        svgElement.appendChild(circleSegment);

        // Build the dynamic textual descriptive legend map elements alongside vector drawing
        const legendItem = document.createElement('div');
        legendItem.className = 'legend-item';
        legendItem.innerHTML = `
            <div class="legend-color-label">
                <div class="color-swatch" style="background-color: ${colorPalette[key]};"></div>
                <span style="text-transform: capitalize;">${key}</span>
            </div>
            <strong>${percentage.toFixed(1)}% <span style="color: #64748b; font-weight:400; font-size:0.8rem;">(${formatCurrency(val)})</span></strong>
        `;
        legendElement.appendChild(legendItem);

        runningOffset += percentage;
    });
}