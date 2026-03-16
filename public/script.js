const setupScreen = document.getElementById('setup-screen');
const mainScreen = document.getElementById('main-screen');
const setupForm = document.getElementById('setup-form');

const displayBalance = document.getElementById('display-balance');
const displayIncome = document.getElementById('display-income');
const allocationList = document.getElementById('allocation-list');
const expenseListHTML = document.getElementById('expense-list');

const expenseModal = document.getElementById('expense-modal');
const allocationModal = document.getElementById('allocation-modal');
const expenseForm = document.getElementById('expense-form');
const allocationForm = document.getElementById('allocation-form');

const expenseCategorySelect = document.getElementById('expense-category');

let userProfile = null;
let expenses = [];
let currencySymbol = '$';

const API_PROFILE = '/api/profile';
const API_EXPENSES = '/api/expenses';

const symbols = {
    'USD': '$',
    'EUR': '€',
    'GBP': '£',
    'INR': '₹',
    'JPY': '¥'
};

// --- Initialization ---

async function init() {
    console.log('Initializing Expense Tracker...');
    try {
        await fetchProfile();
        await fetchExpenses();
        
        // Populate setup fields with existing data if available
        if (userProfile) {
            document.getElementById('setup-income').value = userProfile.income;
            document.getElementById('setup-currency').value = userProfile.currency;
        }

        // Always show setup screen on refresh as requested
        showSetupScreen();
        
    } catch (err) {
        console.error('Initialization error', err);
        showSetupScreen();
    }
}

async function fetchProfile() {
    try {
        const res = await fetch(API_PROFILE);
        if (res.ok) {
            userProfile = await res.json();
            currencySymbol = symbols[userProfile.currency] || '$';
        }
    } catch (err) {
        console.error('Profile fetch failed', err);
    }
}

async function fetchExpenses() {
    try {
        const res = await fetch(API_EXPENSES);
        expenses = await res.json();
        renderDashboard();
    } catch (err) {
        console.error('Expenses fetch failed', err);
    }
}

// --- Navigation ---

function showSetupScreen() {
    setupScreen.style.display = 'flex';
    mainScreen.style.display = 'none';
    document.body.style.backgroundColor = '#ffffff'; // Ensure white bg
}

function showMainScreen() {
    setupScreen.style.display = 'none';
    mainScreen.style.display = 'flex';
}

function resetApp() {
    if (confirm('Are you sure you want to reset all data and start over?')) {
        localStorage.clear();
        location.reload();
    }
}

// --- Event Listeners ---

document.getElementById('settings-btn').onclick = resetApp;

setupForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    const btn = e.target.querySelector('button');
    btn.disabled = true;
    btn.innerText = 'Saving...';

    const profileData = {
        income: parseFloat(document.getElementById('setup-income').value),
        currency: document.getElementById('setup-currency').value,
        allocations: []
    };

    try {
        const res = await fetch(API_PROFILE, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(profileData)
        });
        
        if (res.ok) {
            userProfile = await res.json();
        } else {
            throw new Error('Server responded with error');
        }
    } catch (err) {
        console.warn('API call failed, using local fallback', err);
        userProfile = profileData;
        localStorage.setItem('userProfile', JSON.stringify(userProfile));
    } finally {
        currencySymbol = symbols[userProfile.currency] || '$';
        showMainScreen();
        renderDashboard();
        btn.disabled = false;
        btn.innerText = 'Start Tracking';
    }
});

document.getElementById('add-expense-btn').onclick = () => {
    populateCategories();
    expenseForm.reset();
    document.getElementById('expense-id').value = '';
    document.getElementById('modal-title').innerText = 'Add Expense';
    expenseModal.style.display = 'block';
};

document.getElementById('add-allocation-btn').onclick = () => {
    allocationForm.reset();
    allocationModal.style.display = 'block';
};

document.querySelectorAll('.close-modal').forEach(btn => {
    btn.onclick = () => {
        expenseModal.style.display = 'none';
        allocationModal.style.display = 'none';
    };
});

expenseForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    const id = document.getElementById('expense-id').value;
    const data = {
        description: document.getElementById('expense-desc').value,
        amount: parseFloat(document.getElementById('expense-amount').value),
        category: document.getElementById('expense-category').value
    };

    try {
        const method = id ? 'PUT' : 'POST';
        const url = id ? `${API_EXPENSES}/${id}` : API_EXPENSES;

        const res = await fetch(url, {
            method,
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(data)
        });

        if (res.ok) {
            await fetchExpenses();
        } else {
            throw new Error('API failed');
        }
    } catch (err) {
        console.warn('Expense API failed, using local storage', err);
        if (id) {
            const index = expenses.findIndex(e => e._id === id);
            if (index !== -1) expenses[index] = { ...data, _id: id };
        } else {
            data._id = 'local_' + Date.now();
            expenses.push(data);
        }
        localStorage.setItem('expenses', JSON.stringify(expenses));
        renderDashboard();
    } finally {
        expenseModal.style.display = 'none';
    }
});

allocationForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    const newAlloc = {
        category: document.getElementById('alloc-name').value,
        amount: parseFloat(document.getElementById('alloc-amount').value)
    };

    try {
        userProfile.allocations.push(newAlloc);

        const res = await fetch(API_PROFILE, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(userProfile)
        });

        if (res.ok) {
            userProfile = await res.json();
        }
    } catch (err) {
        console.warn('Allocation API failed, using local storage', err);
        localStorage.setItem('userProfile', JSON.stringify(userProfile));
    } finally {
        allocationModal.style.display = 'none';
        renderDashboard();
    }
});

// --- UI Rendering ---

function renderDashboard() {
    displayIncome.innerText = `${currencySymbol}${userProfile.income.toFixed(2)}`;
    
    // Calculate totals
    const totalSpent = expenses.reduce((sum, exp) => sum + exp.amount, 0);
    const balance = userProfile.income - totalSpent;
    displayBalance.innerText = `${currencySymbol}${balance.toFixed(2)}`;

    // Render Allocations
    allocationList.innerHTML = '';
    userProfile.allocations.forEach(alloc => {
        const spentInCat = expenses
            .filter(e => e.category === alloc.category)
            .reduce((sum, e) => sum + e.amount, 0);
        
        const percent = Math.min((spentInCat / alloc.amount) * 100, 100);
        
        const div = document.createElement('div');
        div.className = 'alloc-item';
        div.innerHTML = `
            <div class="alloc-info">
                <span>${alloc.category}</span>
                <span>${currencySymbol}${spentInCat.toFixed(2)} / ${currencySymbol}${alloc.amount.toFixed(2)}</span>
            </div>
            <div class="alloc-progress">
                <div class="progress-bar" style="width: ${percent}%"></div>
            </div>
        `;
        allocationList.appendChild(div);
    });

    // Render Expenses
    expenseListHTML.innerHTML = '';
    expenses.forEach(exp => {
        const div = document.createElement('div');
        div.className = 'expense-item';
        div.innerHTML = `
            <div class="expense-info">
                <div class="desc">${exp.description}</div>
                <div class="cat">${exp.category}</div>
            </div>
            <div class="expense-actions">
                <span class="expense-amt">${currencySymbol}${exp.amount.toFixed(2)}</span>
                <button class="icon-btn" onclick="deleteExpense('${exp._id}')">🗑️</button>
            </div>
        `;
        expenseListHTML.appendChild(div);
    });
}

function populateCategories() {
    expenseCategorySelect.innerHTML = '';
    userProfile.allocations.forEach(alloc => {
        const opt = document.createElement('option');
        opt.value = alloc.category;
        opt.innerText = alloc.category;
        expenseCategorySelect.appendChild(opt);
    });
    if (userProfile.allocations.length === 0) {
        const opt = document.createElement('option');
        opt.value = 'General';
        opt.innerText = 'General (Add allocation first)';
        expenseCategorySelect.appendChild(opt);
    }
}

async function deleteExpense(id) {
    if (confirm('Delete this expense?')) {
        const res = await fetch(`${API_EXPENSES}/${id}`, { method: 'DELETE' });
        if (res.ok) await fetchExpenses();
    }
}

// Start
init();
