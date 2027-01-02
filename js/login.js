
import { auth } from './auth.js';

const form = document.querySelector('#loginForm');
const errorBox = document.querySelector('#loginError');
const button = document.querySelector('#loginBtn');

function showError(message) {
    errorBox.textContent = message;
    errorBox.classList.remove('hidden');
}

// Check whether the user already has a Supabase session
async function checkSession() {
    if (await auth.hasSession()) {
        location.replace('index.html');
    }
}

checkSession();

form.addEventListener('submit', async (event) => {
    event.preventDefault();

    errorBox.classList.add('hidden');

    const email = document.querySelector('#email').value.trim();
    const password = document.querySelector('#password').value;

    if (!email || !password) {
        showError('Please enter your email and password.');
        return;
    }

    button.disabled = true;
    button.textContent = 'Signing in…';

    try {
        await auth.login(email, password);

        location.replace('index.html');

    } catch (error) {
        showError(error.message || 'Unable to sign in. Please try again.');

    } finally {
        button.disabled = false;
        button.innerHTML = 'Sign in <span>→</span>';
    }
});
