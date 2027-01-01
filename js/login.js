import { auth } from './auth.js';
if(auth.accessToken && auth.refreshToken) location.replace('index.html');
const form=document.querySelector('#loginForm'), errorBox=document.querySelector('#loginError'), button=document.querySelector('#loginBtn');
document.querySelector('#fillDemo').addEventListener('click',()=>{document.querySelector('#username').value='emilys';document.querySelector('#password').value='emilyspass'});
form.addEventListener('submit',async event=>{event.preventDefault();errorBox.classList.add('hidden');const username=document.querySelector('#username').value.trim(),password=document.querySelector('#password').value;if(!username||!password){showError('Please enter both username and password.');return}button.disabled=true;button.textContent='Signing in…';try{await auth.login(username,password);location.replace('index.html')}catch(error){showError(error.message==='Invalid credentials'?'Incorrect username or password.':error.message)}finally{button.disabled=false;button.innerHTML='Sign in <span>→</span>'}});
function showError(message){errorBox.textContent=message;errorBox.classList.remove('hidden')}
