
import { auth } from './auth.js';

// Redirect to dashboard if already logged in
if (auth.accessToken && auth.refreshToken) {
    location.replace('index.html');
}

const form = document.querySelector('#loginForm');
const errorBox = document.querySelector('#loginError');
const button = document.querySelector('#loginBtn');
const fillDemo = document.querySelector('#fillDemo');

// Fill demo credentials
if (fillDemo) {
    fillDemo.addEventListener('click', () => {
        document.querySelector('#username').value = 'emilys';
        document.querySelector('#password').value = 'emilyspass';
    });
}

// Login form submission
form.addEventListener('submit', async (event) => {
    event.preventDefault();

    errorBox.classList.add('hidden');

    const username = document.querySelector('#username').value.trim();
    const password = document.querySelector('#password').value;

    if (!username || !password) {
        showError('Please enter both username and password.');
        return;
    }

    button.disabled = true;
    button.textContent = 'Signing in…';

    try {
        await auth.login(username, password);

        location.replace('index.html');
    } catch (error) {
        showError(
            error.message === 'Invalid credentials'
                ? 'Incorrect username or password.'
                : error.message
        );
    } finally {
        button.disabled = false;
        button.innerHTML = 'Sign in <span>→</span>';
    }
});


function showError(message) {
    errorBox.textContent = message;
    errorBox.classList.remove('hidden');
}
