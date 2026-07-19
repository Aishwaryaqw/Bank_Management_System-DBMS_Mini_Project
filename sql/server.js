const express = require('express');
const sqlite3 = require('sqlite3').verbose();
const cors = require('cors');
const bodyParser = require('body-parser');
const path = require('path');

const app = express();
const PORT = process.env.PORT || 3001;

app.use(cors());
app.use(bodyParser.json());
app.use(express.static(path.join(__dirname, 'public')));

const db = new sqlite3.Database('./bank.db', (err) => {
    if (err) {
        console.error('Error connecting to database:', err.message);
    } else {
        console.log('Connected to the SQLite database.');

        // Ensure tables exist
        db.run(`CREATE TABLE IF NOT EXISTS accounts (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            name TEXT NOT NULL,
            account_number TEXT NOT NULL UNIQUE,
            account_type TEXT NOT NULL,
            balance REAL NOT NULL,
            pin TEXT NOT NULL DEFAULT '1234'
        )`, (err) => {
            if (err) console.error(err);
            // If table existed without pin, add it. Ignore error if already exists.
            db.run(`ALTER TABLE accounts ADD COLUMN pin TEXT DEFAULT '1234'`, (err) => { });
        });

        db.run(`CREATE TABLE IF NOT EXISTS transactions (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            account_id INTEGER,
            type TEXT NOT NULL,
            amount REAL NOT NULL,
            date TEXT NOT NULL,
            description TEXT,
            FOREIGN KEY (account_id) REFERENCES accounts(id)
        )`);
    }
});

// Login
app.post('/api/login', (req, res) => {
    const { account_number, pin } = req.body;

    // Admin login
    if (account_number === 'admin' && pin === 'admin') {
        return res.json({ role: 'admin', message: 'Admin login successful' });
    }

    // User login
    db.get('SELECT * FROM accounts WHERE account_number = ? AND pin = ?', [account_number, pin], (err, row) => {
        if (err) return res.status(500).json({ error: err.message });
        if (!row) return res.status(401).json({ error: 'Invalid account number or PIN' });

        res.json({ role: 'user', account: row, message: 'Login successful' });
    });
});

// Get all accounts (Admin)
app.get('/api/accounts', (req, res) => {
    db.all('SELECT * FROM accounts', [], (err, rows) => {
        if (err) return res.status(500).json({ error: err.message });
        res.json({ data: rows });
    });
});

// Create new account
app.post('/api/accounts', (req, res) => {
    const { name, account_number, account_type, balance, pin } = req.body;
    const accountPin = pin || '1234';

    if (!name || !account_number || !account_type || balance === undefined) {
        return res.status(400).json({ error: 'Please provide all required fields' });
    }

    const sql = 'INSERT INTO accounts (name, account_number, account_type, balance, pin) VALUES (?, ?, ?, ?, ?)';
    db.run(sql, [name, account_number, account_type, balance, accountPin], function (err) {
        if (err) return res.status(400).json({ error: err.message });
        res.json({
            message: 'Account added successfully',
            data: { id: this.lastID, name, account_number, account_type, balance }
        });
    });
});

// Update account (Admin)
app.put('/api/accounts/:id', (req, res) => {
    const { name, account_number, account_type, balance, pin } = req.body;
    const { id } = req.params;

    const sql = 'UPDATE accounts SET name = coalesce(?, name), account_number = coalesce(?, account_number), account_type = coalesce(?, account_type), balance = coalesce(?, balance), pin = coalesce(?, pin) WHERE id = ?';
    db.run(sql, [name, account_number, account_type, balance, pin, id], function (err) {
        if (err) return res.status(400).json({ error: err.message });
        res.json({ message: 'Account updated successfully', changes: this.changes });
    });
});

// Delete account (Admin)
app.delete('/api/accounts/:id', (req, res) => {
    const { id } = req.params;
    db.run('DELETE FROM accounts WHERE id = ?', id, function (err) {
        if (err) return res.status(400).json({ error: err.message });
        res.json({ message: 'Account deleted successfully' });
    });
});

// Transact (User)
app.post('/api/transactions', (req, res) => {
    const { account_id, type, amount, description } = req.body;

    if (!account_id || !type || amount === undefined || amount <= 0) {
        return res.status(400).json({ error: 'Invalid transaction details' });
    }

    db.get('SELECT balance, account_number FROM accounts WHERE id = ?', [account_id], (err, row) => {
        if (err) return res.status(500).json({ error: err.message });
        if (!row) return res.status(404).json({ error: 'Account not found' });

        let newBalance = row.balance;

        if (type === 'Transfer') {
            const { target_account_number } = req.body;
            if (!target_account_number) {
                return res.status(400).json({ error: 'Target account number is required for transfer' });
            }
            if (newBalance < amount) {
                return res.status(400).json({ error: 'Insufficient funds' });
            }

            db.get('SELECT id, balance FROM accounts WHERE account_number = ?', [target_account_number], (err, targetRow) => {
                if (err) return res.status(500).json({ error: err.message });
                if (!targetRow) return res.status(404).json({ error: 'Target account not found' });

                if (targetRow.id === account_id) {
                    return res.status(400).json({ error: 'Cannot transfer to the same account' });
                }

                newBalance -= amount;
                const targetNewBalance = targetRow.balance + amount;

                db.serialize(() => {
                    db.run('UPDATE accounts SET balance = ? WHERE id = ?', [newBalance, account_id]);
                    db.run('UPDATE accounts SET balance = ? WHERE id = ?', [targetNewBalance, targetRow.id]);

                    const date = new Date().toISOString();
                    const descOut = description || `Transfer to ${target_account_number}`;
                    const descIn = `Transfer from ${row.account_number || account_id}`;

                    db.run('INSERT INTO transactions (account_id, type, amount, date, description) VALUES (?, ?, ?, ?, ?)',
                        [account_id, 'Transfer Out', amount, date, descOut]);

                    db.run('INSERT INTO transactions (account_id, type, amount, date, description) VALUES (?, ?, ?, ?, ?)',
                        [targetRow.id, 'Transfer In', amount, date, descIn], function (err) {
                            if (err) {
                                return res.status(500).json({ error: err.message });
                            }
                            res.json({
                                message: 'Transfer successful',
                                newBalance,
                                transaction: { id: this.lastID - 1, account_id, type: 'Transfer Out', amount, date, description: descOut }
                            });
                        });
                });
            });
            return; // End execution here for Transfer
        } else if (type === 'Withdraw') {
            if (newBalance < amount) {
                return res.status(400).json({ error: 'Insufficient funds' });
            }
            newBalance -= amount;
        } else if (type === 'Deposit') {
            newBalance += amount;
        } else {
            return res.status(400).json({ error: 'Invalid transaction type' });
        }

        db.serialize(() => {
            db.run('UPDATE accounts SET balance = ? WHERE id = ?', [newBalance, account_id], function (err) {
                if (err) console.error(err);
            });

            const date = new Date().toISOString();
            db.run('INSERT INTO transactions (account_id, type, amount, date, description) VALUES (?, ?, ?, ?, ?)',
                [account_id, type, amount, date, description], function (err) {
                    if (err) {
                        return res.status(500).json({ error: err.message });
                    }
                    res.json({
                        message: 'Transaction successful',
                        newBalance,
                        transaction: { id: this.lastID, account_id, type, amount, date, description }
                    });
                });
        });
    });
});

// Get User's Transactions
app.get('/api/accounts/:id/transactions', (req, res) => {
    const { id } = req.params;
    db.all('SELECT * FROM transactions WHERE account_id = ? ORDER BY date DESC', [id], (err, rows) => {
        if (err) return res.status(500).json({ error: err.message });
        res.json({ data: rows });
    });
});

// Get User's Latest Account Info
app.get('/api/accounts/:id', (req, res) => {
    const { id } = req.params;
    db.get('SELECT * FROM accounts WHERE id = ?', [id], (err, row) => {
        if (err) return res.status(500).json({ error: err.message });
        if (!row) return res.status(404).json({ error: 'Account not found' });
        res.json({ data: row });
    });
});

app.listen(PORT, () => {
    console.log(`Server running on http://localhost:${PORT}`);
});
