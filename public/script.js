const API_URL = '/api';

// State
let currentUser = null; // { role: 'admin' | 'user', account: {...} }
let accounts = [];

// DOM Elements
const loginScreen = document.getElementById('login-screen');
const signupScreen = document.getElementById('signup-screen');
const appContainer = document.getElementById('app-container');
const loginForm = document.getElementById('login-form');
const signupForm = document.getElementById('signup-form');
const logoutBtn = document.getElementById('logout-btn');

const navMenu = document.getElementById('nav-menu');
const headerTitle = document.getElementById('header-title');
const userNameDisplay = document.getElementById('user-name-display');
const userAvatar = document.getElementById('user-avatar');

const adminDashboard = document.getElementById('admin-dashboard');
const userDashboard = document.getElementById('user-dashboard');
const addAccountSection = document.getElementById('add-account');
const reviewAccountsSection = document.getElementById('review-accounts');

// Forms & Inputs
const addAccountForm = document.getElementById('add-account-form');
const editAccountForm = document.getElementById('edit-account-form');
const transactionForm = document.getElementById('transaction-form');
const searchInput = document.getElementById('search-input');

// Tables
const accountsTbody = document.getElementById('accounts-tbody');
const transactionsTbody = document.getElementById('transactions-tbody');

// Modals & Toast
const editModal = document.getElementById('edit-modal');
const receiptModal = document.getElementById('receipt-modal');
const closeBtns = document.querySelectorAll('.close-modal, .close-modal-btn');
const toast = document.getElementById('toast');

document.addEventListener('DOMContentLoaded', () => {
    setupEventListeners();
});

function setupEventListeners() {
    loginForm.addEventListener('submit', handleLogin);
    signupForm.addEventListener('submit', handleSignup);
    logoutBtn.addEventListener('click', handleLogout);
    
    document.getElementById('show-signup').addEventListener('click', (e) => {
        e.preventDefault();
        loginScreen.classList.remove('active');
        loginScreen.classList.add('hidden');
        signupScreen.classList.remove('hidden');
        signupScreen.classList.add('active');
    });

    document.getElementById('show-login').addEventListener('click', (e) => {
        e.preventDefault();
        signupScreen.classList.remove('active');
        signupScreen.classList.add('hidden');
        loginScreen.classList.remove('hidden');
        loginScreen.classList.add('active');
    });
    
    addAccountForm.addEventListener('submit', handleAddAccount);
    editAccountForm.addEventListener('submit', handleEditAccount);
    transactionForm.addEventListener('submit', handleTransaction);
    
    document.getElementById('trans-type').addEventListener('change', (e) => {
        const targetGroup = document.getElementById('trans-target-group');
        const targetInput = document.getElementById('trans-target');
        if (e.target.value === 'Transfer') {
            targetGroup.style.display = 'block';
            targetInput.required = true;
        } else {
            targetGroup.style.display = 'none';
            targetInput.required = false;
        }
    });
    
    searchInput.addEventListener('input', handleSearch);
    
    closeBtns.forEach(btn => {
        btn.addEventListener('click', () => {
            editModal.classList.remove('active');
            receiptModal.classList.remove('active');
        });
    });
}

async function handleLogin(e) {
    e.preventDefault();
    const account_number = document.getElementById('login-account').value;
    const pin = document.getElementById('login-pin').value;
    
    try {
        const res = await fetch(`${API_URL}/login`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ account_number, pin })
        });
        
        const data = await res.json();
        if (res.ok) {
            currentUser = data;
            loginScreen.classList.remove('active');
            loginScreen.classList.add('hidden');
            appContainer.classList.remove('hidden');
            appContainer.classList.add('active');
            
            initApp();
            showToast(data.message, 'success');
        } else {
            showToast(data.error, 'error');
        }
    } catch (err) {
        showToast('Login failed', 'error');
    }
}

async function handleSignup(e) {
    e.preventDefault();
    
    // Generate a random 10 digit account number
    const account_number = Math.floor(1000000000 + Math.random() * 9000000000).toString();
    
    const accData = {
        name: document.getElementById('reg-name').value,
        account_number: account_number,
        pin: document.getElementById('reg-pin').value,
        account_type: document.getElementById('reg-type').value,
        balance: parseFloat(document.getElementById('reg-balance').value)
    };
    
    try {
        const res = await fetch(`${API_URL}/accounts`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(accData)
        });
        const data = await res.json();
        
        if (res.ok) {
            showToast(`Success! Your Account Number is ${account_number}. Please login.`);
            signupForm.reset();
            // Automatically switch back to login and prefill account number
            document.getElementById('show-login').click();
            document.getElementById('login-account').value = account_number;
        } else {
            showToast(data.error || 'Failed to create account', 'error');
        }
    } catch(err) {
        showToast('Error creating account', 'error');
    }
}

function handleLogout() {
    currentUser = null;
    appContainer.classList.remove('active');
    appContainer.classList.add('hidden');
    loginScreen.classList.remove('hidden');
    loginScreen.classList.add('active');
    signupScreen.classList.remove('active');
    signupScreen.classList.add('hidden');
    loginForm.reset();
}

function initApp() {
    navMenu.innerHTML = '';
    userNameDisplay.textContent = currentUser.role === 'admin' ? 'Admin User' : currentUser.account.name;
    userAvatar.textContent = currentUser.role === 'admin' ? 'A' : currentUser.account.name.charAt(0).toUpperCase();

    if (currentUser.role === 'admin') {
        navMenu.innerHTML = `
            <button class="nav-item active" data-tab="admin-dashboard"><i class="fa-solid fa-chart-pie"></i> Dashboard</button>
            <button class="nav-item" data-tab="add-account"><i class="fa-solid fa-user-plus"></i> Add Account</button>
            <button class="nav-item" data-tab="review-accounts"><i class="fa-solid fa-list-ul"></i> Review Accounts</button>

        `;
        switchTab('admin-dashboard');
        fetchAccounts();
    } else {
        navMenu.innerHTML = `
            <button class="nav-item active" data-tab="user-dashboard"><i class="fa-solid fa-wallet"></i> My Account</button>
        `;
        document.getElementById('welcome-user-msg').textContent = `Welcome, ${currentUser.account.name}`;
        document.getElementById('user-acc-num-stat').textContent = currentUser.account.account_number;
        switchTab('user-dashboard');
        fetchUserData();
    }
    
    document.querySelectorAll('.nav-item').forEach(item => {
        item.addEventListener('click', (e) => {
            document.querySelectorAll('.nav-item').forEach(n => n.classList.remove('active'));
            item.classList.add('active');
            switchTab(item.getAttribute('data-tab'));
        });
    });
}

function switchTab(tabId) {
    document.querySelectorAll('.tab-content').forEach(c => c.classList.remove('active'));
    const tab = document.getElementById(tabId);
    if(tab) tab.classList.add('active');
    
    if (tabId === 'admin-dashboard' || tabId === 'review-accounts') fetchAccounts();
    if (tabId === 'user-dashboard') fetchUserData();
}

async function fetchAccounts() {
    if(currentUser.role !== 'admin') return;
    try {
        const res = await fetch(`${API_URL}/accounts`);
        const data = await res.json();
        if (res.ok) {
            accounts = data.data;
            renderAccounts(accounts);
            
            document.getElementById('total-accounts-stat').textContent = accounts.length;
            const total = accounts.reduce((sum, acc) => sum + parseFloat(acc.balance), 0);
            document.getElementById('total-funds-stat').textContent = '₹' + total.toLocaleString('en-IN', {minimumFractionDigits:2});
        }
    } catch (err) {
        console.error(err);
    }
}

function renderAccounts(data) {
    accountsTbody.innerHTML = '';
    if (data.length === 0) {
        document.getElementById('empty-state').classList.remove('hidden');
        return;
    }
    document.getElementById('empty-state').classList.add('hidden');
    data.forEach(acc => {
        const tr = document.createElement('tr');
        tr.innerHTML = `
            <td>#${acc.id}</td>
            <td>${acc.name}</td>
            <td>${acc.account_number}</td>
            <td><span class="type-badge type-${acc.account_type.toLowerCase()}">${acc.account_type}</span></td>
            <td>₹${parseFloat(acc.balance).toLocaleString('en-IN', {minimumFractionDigits:2})}</td>
            <td>
                <button class="btn-action btn-edit" onclick="openEditModal(${acc.id})"><i class="fa-solid fa-pen"></i></button>
                <button class="btn-action btn-delete" onclick="deleteAccount(${acc.id})"><i class="fa-solid fa-trash"></i></button>
            </td>
        `;
        accountsTbody.appendChild(tr);
    });
}

function handleSearch(e) {
    const term = e.target.value.toLowerCase();
    const filtered = accounts.filter(acc => acc.name.toLowerCase().includes(term) || acc.account_number.toLowerCase().includes(term));
    renderAccounts(filtered);
}

async function handleAddAccount(e) {
    e.preventDefault();
    const accData = {
        name: document.getElementById('acc-name').value,
        account_number: document.getElementById('acc-number').value,
        pin: document.getElementById('acc-pin').value,
        account_type: document.getElementById('acc-type').value,
        balance: parseFloat(document.getElementById('acc-balance').value)
    };
    try {
        const res = await fetch(`${API_URL}/accounts`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(accData)
        });
        const data = await res.json();
        if (res.ok) {
            showToast('Account created!');
            addAccountForm.reset();
        } else showToast(data.error, 'error');
    } catch(err) { showToast('Error', 'error'); }
}

window.deleteAccount = async function(id) {
    if (!confirm('Are you sure?')) return;
    try {
        const res = await fetch(`${API_URL}/accounts/${id}`, { method: 'DELETE' });
        if (res.ok) { showToast('Deleted'); fetchAccounts(); }
    } catch(err) {}
}

window.openEditModal = function(id) {
    const acc = accounts.find(a => a.id === id);
    if (!acc) return;
    document.getElementById('edit-id').value = acc.id;
    document.getElementById('edit-name').value = acc.name;
    document.getElementById('edit-number').value = acc.account_number;
    document.getElementById('edit-type').value = acc.account_type;
    document.getElementById('edit-balance').value = acc.balance;
    editModal.classList.add('active');
}

async function handleEditAccount(e) {
    e.preventDefault();
    const id = document.getElementById('edit-id').value;
    const accData = {
        name: document.getElementById('edit-name').value,
        account_number: document.getElementById('edit-number').value,
        account_type: document.getElementById('edit-type').value,
        balance: parseFloat(document.getElementById('edit-balance').value)
    };
    try {
        const res = await fetch(`${API_URL}/accounts/${id}`, {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(accData)
        });
        if (res.ok) { showToast('Updated'); editModal.classList.remove('active'); fetchAccounts(); }
    } catch(err){}
}

// User Actions
async function fetchUserData() {
    if(currentUser.role !== 'user') return;
    try {
        const res = await fetch(`${API_URL}/accounts/${currentUser.account.id}`);
        const data = await res.json();
        if(res.ok) {
            currentUser.account = data.data; // update balance
            document.getElementById('user-balance-stat').textContent = '₹' + parseFloat(data.data.balance).toLocaleString('en-IN', {minimumFractionDigits:2});
        }
        
        const txRes = await fetch(`${API_URL}/accounts/${currentUser.account.id}/transactions`);
        const txData = await txRes.json();
        if(txRes.ok) renderTransactions(txData.data);
    } catch(err){}
}

function renderTransactions(data) {
    transactionsTbody.innerHTML = '';
    if(data.length === 0) {
        transactionsTbody.innerHTML = '<tr><td colspan="6" style="text-align:center">No transactions found</td></tr>';
        return;
    }
    data.forEach(tx => {
        const tr = document.createElement('tr');
        const d = new Date(tx.date).toLocaleString();
        const amtStr = '₹' + parseFloat(tx.amount).toLocaleString('en-IN', {minimumFractionDigits:2});
        const isPositive = tx.type === 'Deposit' || tx.type === 'Transfer In';
        const typeClass = isPositive ? 'type-savings' : 'type-loan';
        
        tr.innerHTML = `
            <td>#${tx.id}</td>
            <td>${d}</td>
            <td><span class="type-badge ${typeClass}">${tx.type}</span></td>
            <td>${tx.description || '-'}</td>
            <td style="font-weight:bold; color: ${isPositive ? 'var(--secondary)' : 'var(--danger)'}">
                ${isPositive ? '+' : '-'}${amtStr}
            </td>
            <td><button class="btn-secondary" style="padding: 6px 12px; font-size:12px;" onclick='showReceipt(${JSON.stringify(tx)}, "${amtStr}", "${d}")'>View Receipt</button></td>
        `;
        transactionsTbody.appendChild(tr);
    });
}

async function handleTransaction(e) {
    e.preventDefault();
    const type = document.getElementById('trans-type').value;
    const txData = {
        account_id: currentUser.account.id,
        type: type,
        amount: parseFloat(document.getElementById('trans-amount').value),
        description: document.getElementById('trans-desc').value
    };
    if (type === 'Transfer') {
        txData.target_account_number = document.getElementById('trans-target').value;
    }
    
    try {
        const res = await fetch(`${API_URL}/transactions`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(txData)
        });
        const data = await res.json();
        if (res.ok) {
            showToast('Transaction Successful!');
            transactionForm.reset();
            document.getElementById('trans-target-group').style.display = 'none';
            document.getElementById('trans-target').required = false;
            fetchUserData();
            const amtStr = '₹' + parseFloat(data.transaction.amount).toLocaleString('en-IN', {minimumFractionDigits:2});
            const d = new Date(data.transaction.date).toLocaleString();
            showReceipt(data.transaction, amtStr, d);
        } else {
            showToast(data.error, 'error');
        }
    } catch(err) { showToast('Error processing transaction', 'error'); }
}

window.showReceipt = function(tx, amtStr, dateStr) {
    document.getElementById('rec-id').textContent = tx.id;
    document.getElementById('rec-date').textContent = dateStr;
    document.getElementById('rec-acc').textContent = currentUser.account.account_number;
    document.getElementById('rec-type').textContent = tx.type;
    document.getElementById('rec-desc').textContent = tx.description || 'N/A';
    document.getElementById('rec-amt').textContent = amtStr;
    
    receiptModal.classList.add('active');
}

function showToast(msg, type='success') {
    document.getElementById('toast-message').textContent = msg;
    toast.className = `toast show ${type}`;
    document.getElementById('toast-icon').className = type === 'success' ? 'fa-solid fa-circle-check' : 'fa-solid fa-circle-exclamation';
    setTimeout(() => toast.classList.remove('show'), 3000);
}

// Chatbot Logic
const chatbotToggle = document.getElementById('chatbot-toggle');
const chatbotWindow = document.getElementById('chatbot-window');
const chatbotClose = document.getElementById('chatbot-close');
const chatbotForm = document.getElementById('chatbot-form');
const chatbotInput = document.getElementById('chatbot-input');
const chatbotMessages = document.getElementById('chatbot-messages');

if (chatbotToggle) {
    chatbotToggle.addEventListener('click', () => {
        chatbotWindow.classList.toggle('hidden');
    });
}

if (chatbotClose) {
    chatbotClose.addEventListener('click', () => {
        chatbotWindow.classList.add('hidden');
    });
}

if (chatbotForm) {
    chatbotForm.addEventListener('submit', (e) => {
        e.preventDefault();
        const msg = chatbotInput.value.trim();
        if (!msg) return;
        
        // Add user message
        appendChatMessage(msg, 'user-msg');
        chatbotInput.value = '';
        
        // Bot response (mock logic)
        setTimeout(() => {
            const lowerMsg = msg.toLowerCase();
            let reply = "I'm sorry, I don't understand that. Could you try asking in a different way?";
            
            if (lowerMsg.includes('hello') || lowerMsg.includes('hi')) {
                reply = "Hello! How can I assist you with your banking needs today?";
            } else if (lowerMsg.includes('balance')) {
                reply = "You can check your balance in the 'My Account' section after logging in.";
            } else if (lowerMsg.includes('transfer')) {
                reply = "To transfer funds, go to the 'Perform Transaction' area and select 'Transfer'. You'll need the target account number.";
            } else if (lowerMsg.includes('loan') || lowerMsg.includes('interest')) {
                reply = "We offer competitive rates for various loans. Please contact a bank representative for more details.";
            } else if (lowerMsg.includes('admin')) {
                reply = "If you are an admin, you can log in with your admin credentials to manage accounts.";
            } else if (lowerMsg.includes('deposit') || lowerMsg.includes('withdraw')) {
                reply = "You can deposit or withdraw funds from the 'Perform Transaction' section.";
            } else if (lowerMsg.includes('open') && lowerMsg.includes('account')) {
                reply = "You can easily open a new account by clicking the 'Create one' link on the login screen.";
            } else if (lowerMsg.includes('pin') || lowerMsg.includes('forgot')) {
                reply = "If you forgot your PIN, please contact a bank administrator to securely reset your account credentials.";
            }
            
            appendChatMessage(reply, 'bot-msg');
        }, 600);
    });
}

function appendChatMessage(text, className) {
    const div = document.createElement('div');
    div.className = `chat-msg ${className}`;
    div.textContent = text;
    chatbotMessages.appendChild(div);
    chatbotMessages.scrollTop = chatbotMessages.scrollHeight;
}

// Suggestion Chips Logic
const suggestionChips = document.querySelectorAll('.suggestion-chip');
suggestionChips.forEach(chip => {
    chip.addEventListener('click', () => {
        const msg = chip.textContent;
        chatbotInput.value = msg;
        // Trigger submit
        chatbotForm.dispatchEvent(new Event('submit'));
    });
});
