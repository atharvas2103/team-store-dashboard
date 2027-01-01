
import { api } from './api.js';
import { auth } from './auth.js';

const $ = selector => document.querySelector(selector);

const state = {
  products: [],
  total: 0,
  page: 0,
  limit: 10,
  query: '',
  category: '',
  sort: 'default',
  users: [],
  profile: null
};

const role = () => auth.user?.role || state.profile?.role || 'user';
const canEdit = () => ['admin', 'moderator'].includes(role());
const isAdmin = () => role() === 'admin';

const safe = value => String(value ?? '').replace(/[&<>"']/g, char => ({
  '&': '&amp;',
  '<': '&lt;',
  '>': '&gt;',
  '"': '&quot;',
  "'": '&#39;'
}[char]));

const money = value => new Intl.NumberFormat('en-US', {
  style: 'currency',
  currency: 'USD'
}).format(Number(value) || 0);

let searchTimer;
let toastTimer;

const PRODUCT_STORAGE_KEY = 'teamstore_product_changes';

function getProductChanges() {
  try {
    return JSON.parse(localStorage.getItem(PRODUCT_STORAGE_KEY)) || {
      added: [],
      updated: {},
      deleted: []
    };
  } catch {
    return { added: [], updated: {}, deleted: [] };
  }
}

function saveProductChanges(changes) {
  localStorage.setItem(PRODUCT_STORAGE_KEY, JSON.stringify(changes));
}

/* =========================================
   INITIALIZATION
========================================= */

async function init() {
  const profile = await auth.ensureSession();
  if (!profile) return;

  state.profile = profile;

  const fullName = [profile.firstName, profile.lastName]
    .filter(Boolean)
    .join(' ');

  $('#userName').textContent = fullName || profile.username || 'User';
  $('#userRole').textContent = role();

  $('#avatar').textContent = (
    profile.firstName || profile.username || 'U'
  ).charAt(0).toUpperCase();

  $('#avatar').setAttribute('aria-label', 'Open profile');

  if (canEdit()) {
    $('#addProductBtn').classList.remove('hidden');
  }

  if (isAdmin()) {
    $('#usersNav').classList.remove('hidden');
  }

  bindEvents();

  await loadCategories();
  await loadProducts();
}

/* =========================================
   EVENT LISTENERS
========================================= */

function bindEvents() {

  $('#changePasswordForm').addEventListener(
  'submit',
  changePassword
  );


  $('#logoutBtn').addEventListener('click', () => auth.logout());

  // Profile navigation
  $('#avatar').addEventListener('click', () => switchView('profile'));

  $('#profileBackBtn').addEventListener('click', () => {
    switchView('products');
  });

  // Product modal
  $('#addProductBtn').addEventListener('click', () => openModal());
  $('#closeModal').addEventListener('click', closeModal);
  $('#cancelModal').addEventListener('click', closeModal);

  $('#productModal').addEventListener('click', event => {
    if (event.target === $('#productModal')) {
      closeModal();
    }
  });

  $('#productForm').addEventListener('submit', saveProduct);

  // Product search
  $('#searchInput').addEventListener('input', event => {
    clearTimeout(searchTimer);

    searchTimer = setTimeout(() => {
      state.query = event.target.value.trim();
      state.page = 0;
      loadProducts();
    }, 350);
  });

  // Category filter
  $('#categoryFilter').addEventListener('change', event => {
    state.category = event.target.value;
    state.page = 0;
    loadProducts();
  });

  // Sorting
  $('#sortFilter').addEventListener('change', event => {
    state.sort = event.target.value;
    renderProducts();
  });

  // Pagination
  $('#prevBtn').addEventListener('click', () => {
    if (state.page > 0) {
      state.page--;
      loadProducts();
    }
  });

  $('#nextBtn').addEventListener('click', () => {
    if ((state.page + 1) * state.limit < state.total) {
      state.page++;
      loadProducts();
    }
  });

  $('#retryBtn').addEventListener('click', loadProducts);

  // Dark mode
  $('#themeBtn').addEventListener('click', () => {
    document.documentElement.classList.toggle('dark');

    localStorage.setItem(
      'teamstore_theme',
      document.documentElement.classList.contains('dark')
        ? 'dark'
        : 'light'
    );
  });

  if (localStorage.getItem('teamstore_theme') === 'dark') {
    document.documentElement.classList.add('dark');
  }

  // Sidebar navigation
  document.querySelectorAll('[data-view]').forEach(button => {
    button.addEventListener('click', () => {
      switchView(button.dataset.view);
    });
  });

  // Mobile sidebar
  $('#menuBtn').addEventListener('click', () => {
    $('#sidebar').classList.remove('-translate-x-full');
    $('#sidebarShade').classList.remove('hidden');
  });

  $('#sidebarShade').addEventListener('click', () => {
    $('#sidebar').classList.add('-translate-x-full');
    $('#sidebarShade').classList.add('hidden');
  });

  // Product actions
  $('#productsBody').addEventListener('click', handleProductAction);
}

async function changePassword(e) {
  e.preventDefault();

  const currentPassword = $('#currentPassword').value;
  const newPassword = $('#newPassword').value;
  const confirmPassword = $('#confirmPassword').value;

  const button = $('#changePasswordBtn');
  const message = $('#passwordMessage');

  message.classList.remove(
    'hidden',
    'text-rose-600',
    'text-emerald-600'
  );

  if (newPassword.length < 8) {
    message.textContent = 'Password must contain at least 8 characters.';
    message.classList.add('text-rose-600');
    return;
  }

  if (newPassword === currentPassword) {
    message.textContent = 'New password must be different from current password.';
    message.classList.add('text-rose-600');
    return;
  }

  if (newPassword !== confirmPassword) {
    message.textContent = 'New passwords do not match.';
    message.classList.add('text-rose-600');
    return;
  }

  button.disabled = true;
  button.textContent = 'Updating...';

  try {
    // Verify current password
    await api.login({
      username: state.profile.username,
      password: currentPassword
    });

    // Send password update request
    await api.updateUser(state.profile.id, {
      password: newPassword
    });

    $('#changePasswordForm').reset();

    message.textContent =
      'Request accepted. DummyJSON does not permanently save this change; your original password will still work next time.';

    message.classList.add('text-emerald-600');

  } catch (error) {
    message.textContent =
      error.message || 'Unable to verify current password.';

    message.classList.add('text-rose-600');

  } finally {
    button.disabled = false;
    button.textContent = 'Update Password';
  }
}
/* =========================================
   PROFILE PAGE
========================================= */

function renderProfile() {
  const user = state.profile || auth.user || {};

  const fullName = [
    user.firstName,
    user.lastName
  ].filter(Boolean).join(' ') || user.username || 'User';

  const initial = (
    user.firstName || user.username || 'U'
  ).charAt(0).toUpperCase();

  $('#profileInitial').textContent = initial;
  $('#profileName').textContent = fullName;

  $('#profileRole').textContent = (
    user.role || 'user'
  ).toUpperCase();

  $('#profileFullName').textContent = fullName;
  $('#profileUsername').textContent = user.username || 'Not available';
  $('#profileEmail').textContent = user.email || 'Not available';
  $('#profilePhone').textContent = user.phone || 'Not available';
}

/* =========================================
   CATEGORIES
========================================= */

async function loadCategories() {
  try {
    const categories = await api.categories();

    $('#categoryFilter').innerHTML =
      '<option value="">All categories</option>' +
      categories.map(category => `
        <option value="${safe(category)}">
          ${safe(category.replaceAll('-', ' '))}
        </option>
      `).join('');

  } catch {
    // Keep the default category option.
  }
}

/* =========================================
   LOAD PRODUCTS
========================================= */

async function loadProducts() {
  showLoading(true);

  try {
    const result = await api.products(0, 0);
    const changes = getProductChanges();

    let products = (result.products || [])
      .filter(product => !changes.deleted.includes(product.id))
      .map(product => ({
        ...product,
        ...(changes.updated[product.id] || {})
      }));

    // Add locally saved products
    products = [...changes.added, ...products];

    // Search
    if (state.query) {
      const query = state.query.toLowerCase();

      products = products.filter(product =>
        product.title?.toLowerCase().includes(query) ||
        product.description?.toLowerCase().includes(query)
      );
    }

    // Category filter
    if (state.category) {
      products = products.filter(
        product => product.category === state.category
      );
    }

    // Pagination
    state.total = products.length;

    state.products = products.slice(
      state.page * state.limit,
      (state.page + 1) * state.limit
    );

    $('#productsError').classList.add('hidden');

    renderProducts();

  } catch (error) {
    $('#productsError').classList.remove('hidden');
    $('#productsTable').classList.add('hidden');
    $('#emptyState').classList.add('hidden');

    toast(error.message, true);

  } finally {
    showLoading(false);
  }
}

/* =========================================
   LOADING
========================================= */

function showLoading(value) {
  $('#productsLoading').classList.toggle('hidden', !value);

  if (value) {
    $('#productsTable').classList.add('hidden');
    $('#emptyState').classList.add('hidden');
    $('#productsError').classList.add('hidden');
  }
}

/* =========================================
   RENDER PRODUCTS
========================================= */

function renderProducts() {
  const rows = [...state.products];

  if (state.sort === 'title') {
    rows.sort((a, b) => a.title.localeCompare(b.title));
  }

  if (state.sort === 'price-asc') {
    rows.sort((a, b) => a.price - b.price);
  }

  if (state.sort === 'price-desc') {
    rows.sort((a, b) => b.price - a.price);
  }

  // Statistics
  $('#totalStat').textContent = state.total.toLocaleString();

  $('#avgStat').textContent = rows.length
    ? money(
        rows.reduce((sum, product) => sum + product.price, 0) / rows.length
      )
    : money(0);

  $('#stockStat').textContent = rows.filter(
    product => product.stock < 10
  ).length;

  // Product table
  $('#productsBody').innerHTML = rows.map(product => `
    <tr>
      <td>
        <div class="flex items-center gap-3">
          <img
            class="product-img"
            src="${safe(product.thumbnail || product.images?.[0] || '')}"
            alt=""
            onerror="this.style.visibility='hidden'"
          >

          <div>
            <p class="font-semibold text-slate-800 dark:text-slate-100">
              ${safe(product.title)}
            </p>

            <p class="text-[10px] text-slate-400">
              #${product.id}
            </p>
          </div>
        </div>
      </td>

      <td>
        <span class="pill">${safe(product.category)}</span>
      </td>

      <td class="font-semibold">
        ${money(product.price)}
      </td>

      <td>
        <span class="pill ${product.stock < 10 ? 'stock-low' : 'stock-good'}">
          ${product.stock} in stock
        </span>
      </td>

      <td>
        ★ ${Number(product.rating || 0).toFixed(1)}
      </td>

      <td>
        <div class="flex justify-end gap-2">
          ${canEdit() ? `
            <button
              class="text-indigo-600 font-semibold"
              data-action="edit"
              data-id="${product.id}">
              Edit
            </button>
          ` : ''}

          ${isAdmin() ? `
            <button
              class="text-rose-600 font-semibold"
              data-action="delete"
              data-id="${product.id}">
              Delete
            </button>
          ` : ''}
        </div>
      </td>
    </tr>
  `).join('');

  $('#productsTable').classList.toggle('hidden', !rows.length);
  $('#emptyState').classList.toggle('hidden', !!rows.length);

  // Pagination information
  $('#pageInfo').textContent =
    `Showing ${rows.length ? state.page * state.limit + 1 : 0}–${state.page * state.limit + rows.length} of ${state.total} products`;

  $('#pageNumber').textContent =
    `${state.total ? state.page + 1 : 0} / ${Math.max(1, Math.ceil(state.total / state.limit))}`;

  $('#prevBtn').disabled = state.page === 0;

  $('#nextBtn').disabled =
    (state.page + 1) * state.limit >= state.total;
}

/* =========================================
   PRODUCT ACTIONS
========================================= */

function handleProductAction(event) {
  const button = event.target.closest('[data-action]');
  if (!button) return;

  const product = state.products.find(
    item => item.id === Number(button.dataset.id)
  );

  if (!product) return;

  if (button.dataset.action === 'edit' && canEdit()) {
    openModal(product);
  }

  if (button.dataset.action === 'delete' && isAdmin()) {
    deleteProduct(product);
  }
}

/* =========================================
   ADD / EDIT PRODUCT MODAL
========================================= */

function openModal(product = null) {
  if (!canEdit()) return;

  $('#productForm').reset();

  $('#productId').value = product?.id || '';

  $('#modalTitle').textContent = product
    ? 'Edit product'
    : 'Add product';

  $('#productTitle').value = product?.title || '';
  $('#productDescription').value = product?.description || '';
  $('#productPrice').value = product?.price ?? '';
  $('#productStock').value = product?.stock ?? '';
  $('#productCategory').value = product?.category || '';
  $('#productImage').value = product?.thumbnail || '';

  $('#productModal').classList.remove('hidden');
}

function closeModal() {
  $('#productModal').classList.add('hidden');
}

/* =========================================
   SAVE PRODUCT
========================================= */

async function saveProduct(event) {
  event.preventDefault();

  if (!canEdit()) return;

  const id = $('#productId').value;

  const payload = {
    title: $('#productTitle').value.trim(),
    description: $('#productDescription').value.trim(),
    price: Number($('#productPrice').value),
    stock: Number($('#productStock').value),
    category: $('#productCategory').value.trim(),
    thumbnail: $('#productImage').value.trim() ||
      'https://dummyjson.com/image/400x300'
  };

  const button = $('#saveProductBtn');

  button.disabled = true;
  button.textContent = 'Saving...';

  try {
    const changes = getProductChanges();

    if (id) {
      const existing = state.products.find(
        product => product.id === Number(id)
      );

      if (existing?._localOnly) {
        changes.added = changes.added.map(product =>
          product.id === Number(id)
            ? { ...product, ...payload }
            : product
        );

      } else {
        await api.updateProduct(id, payload);

        changes.updated[id] = {
          ...(changes.updated[id] || {}),
          ...payload
        };
      }

      toast('Product updated successfully');

    } else {
      const saved = await api.addProduct(payload);

      changes.added.unshift({
        ...saved,
        ...payload,
        id: Date.now(),
        _localOnly: true
      });

      toast('Product added successfully');
    }

    saveProductChanges(changes);

    closeModal();

    state.page = 0;

    await loadProducts();

  } catch (error) {
    toast(error.message, true);

  } finally {
    button.disabled = false;
    button.textContent = 'Save product';
  }
}

/* =========================================
   DELETE PRODUCT
========================================= */

async function deleteProduct(product) {
  if (!isAdmin()) return;

  if (!confirm(`Delete "${product.title}"?`)) return;

  try {
    const changes = getProductChanges();

    if (product._localOnly) {
      changes.added = changes.added.filter(
        item => item.id !== product.id
      );

    } else {
      await api.deleteProduct(product.id);

      if (!changes.deleted.includes(product.id)) {
        changes.deleted.push(product.id);
      }

      delete changes.updated[product.id];
    }

    saveProductChanges(changes);

    toast('Product deleted successfully');

    if (state.products.length === 1 && state.page > 0) {
      state.page--;
    }

    await loadProducts();

  } catch (error) {
    toast(error.message, true);
  }
}

/* =========================================
   TEAM MEMBERS
========================================= */

async function loadUsers() {
  if (!isAdmin()) return;

  $('#usersLoading').classList.remove('hidden');

  try {
    const data = await api.users();

    state.users = data.users || [];

    $('#usersBody').innerHTML = state.users.map(user => `
      <tr>
        <td>
          <div class="flex items-center gap-3">
            <img
              src="${safe(user.image)}"
              class="w-9 h-9 rounded-full bg-slate-100"
              alt=""
            >

            <span class="font-semibold">
              ${safe(user.firstName)} ${safe(user.lastName)}
            </span>
          </div>
        </td>

        <td>${safe(user.email)}</td>
        <td>${safe(user.username)}</td>

        <td>
          <span class="pill role-${safe(user.role)}">
            ${safe(user.role)}
          </span>
        </td>
      </tr>
    `).join('');

  } catch (error) {
    toast(error.message, true);

  } finally {
    $('#usersLoading').classList.add('hidden');
  }
}

/* =========================================
   PAGE NAVIGATION
========================================= */

function switchView(view) {
  if (view === 'users' && !isAdmin()) return;

  const views = {
    products: '#productsView',
    users: '#usersView',
    profile: '#profileView'
  };

  if (!views[view]) return;

  // Show selected page and hide other pages
  Object.entries(views).forEach(([name, selector]) => {
    $(selector).classList.toggle('hidden', name !== view);
  });

  const titles = {
    products: 'Products',
    users: 'Team members',
    profile: 'My Profile'
  };

  $('#pageTitle').textContent = titles[view];
  $('#crumb').textContent = titles[view];

  // Update active sidebar navigation
  document.querySelectorAll('[data-view]').forEach(button => {
    button.classList.toggle(
      'active',
      button.dataset.view === view
    );
  });

  // Close mobile sidebar
  $('#sidebar').classList.add('-translate-x-full');
  $('#sidebarShade').classList.add('hidden');

  if (view === 'users') {
    loadUsers();
  }

  if (view === 'profile') {
    renderProfile();
  }
}

/* =========================================
   TOAST NOTIFICATIONS
========================================= */

function toast(message, error = false) {
  $('#toast').textContent = message;

  $('#toast').classList.remove('hidden', 'error');

  if (error) {
    $('#toast').classList.add('error');
  }

  clearTimeout(toastTimer);

  toastTimer = setTimeout(() => {
    $('#toast').classList.add('hidden');
  }, 3000);
}

/* =========================================
   START APPLICATION
========================================= */

init().catch(error => {
  console.error(error);
  toast('Unable to initialize dashboard. Please sign in again.', true);
});
