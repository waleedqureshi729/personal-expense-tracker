
const readline = require('readline/promises');
const bcrypt = require('bcrypt');
const pool = require('./src/config/db');

const rl = readline.createInterface({
    input: process.stdin,
    output: process.stdout
});

async function resetPassword() {
    try {
        const email = await rl.question('Enter your registered email: ');
        const password = await rl.question('Enter your new password: ');

        if (password.length < 6) {
            console.log('Password must be at least 6 characters.');
            return;
        }

        const hashedPassword = await bcrypt.hash(password, 10);

        const result = await pool.query(
            'UPDATE users SET password = $1 WHERE email = $2 RETURNING id, email',
            [hashedPassword, email.trim().toLowerCase()]
        );

        if (result.rowCount === 0) {
            console.log('No account found with that email.');
        } else {
            console.log('Password reset successfully!');
            console.log('You can now log in with your new password.');
        }

    } catch (error) {
        console.error('Error:', error.message);
    } finally {
        rl.close();
        await pool.end();
    }
}

resetPassword();
