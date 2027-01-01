import { api } from './api.js';
import { auth } from './auth.js';
const $=s=>document.querySelector(s); const state={products:[],total:0,page:0,limit:10,query:'',category:'',sort:'default',users:[]};
const role=()=>auth.user?.role||'user'; const canEdit=()=>['admin','moderator'].includes(role()); const isAdmin=()=>role()==='admin';
const safe=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const money=value=>new Intl.NumberFormat('en-US',{style:'currency',currency:'USD'}).format(Number(value)||0);
let searchTimer;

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

async function init(){const profile=await auth.ensureSession();if(!profile)return;$('#userName').textContent=`${profile.firstName||''} ${profile.lastName||''}`.trim()||profile.username;$('#userRole').textContent=role();$('#avatar').textContent=(profile.firstName||profile.username||'U').charAt(0).toUpperCase();if(canEdit())$('#addProductBtn').classList.remove('hidden');if(isAdmin())$('#usersNav').classList.remove('hidden');bindEvents();await loadCategories();await loadProducts();}
function bindEvents(){$('#logoutBtn').addEventListener('click',()=>auth.logout());$('#addProductBtn').addEventListener('click',()=>openModal());$('#closeModal').addEventListener('click',closeModal);$('#cancelModal').addEventListener('click',closeModal);$('#productModal').addEventListener('click',e=>{if(e.target===$('#productModal'))closeModal()});$('#productForm').addEventListener('submit',saveProduct);$('#searchInput').addEventListener('input',e=>{clearTimeout(searchTimer);searchTimer=setTimeout(()=>{state.query=e.target.value.trim();state.page=0;loadProducts()},350)});$('#categoryFilter').addEventListener('change',e=>{state.category=e.target.value;state.page=0;loadProducts()});$('#sortFilter').addEventListener('change',e=>{state.sort=e.target.value;renderProducts()});$('#prevBtn').addEventListener('click',()=>{if(state.page>0){state.page--;loadProducts()}});$('#nextBtn').addEventListener('click',()=>{if((state.page+1)*state.limit<state.total){state.page++;loadProducts()}});$('#retryBtn').addEventListener('click',loadProducts);$('#themeBtn').addEventListener('click',()=>{document.documentElement.classList.toggle('dark');localStorage.setItem('teamstore_theme',document.documentElement.classList.contains('dark')?'dark':'light')});if(localStorage.getItem('teamstore_theme')==='dark')document.documentElement.classList.add('dark');document.querySelectorAll('[data-view]').forEach(btn=>btn.addEventListener('click',()=>switchView(btn.dataset.view)));$('#menuBtn').addEventListener('click',()=>{$('#sidebar').classList.remove('-translate-x-full');$('#sidebarShade').classList.remove('hidden')});$('#sidebarShade').addEventListener('click',()=>{$('#sidebar').classList.add('-translate-x-full');$('#sidebarShade').classList.add('hidden')});$('#productsBody').addEventListener('click',handleProductAction);}
async function loadCategories(){try{const categories=await api.categories();$('#categoryFilter').innerHTML='<option value="">All categories</option>'+categories.map(c=>`<option value="${safe(c)}">${safe(c.replaceAll('-',' '))}</option>`).join('')}catch{}}
// async function loadProducts(){showLoading(true);try{let result;if(state.query)result=await api.searchProducts(state.query,state.limit,state.page*state.limit);else if(state.category){const all=await apiRequestCategory(state.category);result={...all,products:all.products.slice(state.page*state.limit,(state.page+1)*state.limit),total:all.total}}else result=await api.products(state.limit,state.page*state.limit);state.products=result.products||[];state.total=result.total||0;$('#productsError').classList.add('hidden');renderProducts()}catch(error){$('#productsError').classList.remove('hidden');$('#productsTable').classList.add('hidden');$('#emptyState').classList.add('hidden');toast(error.message,true)}finally{showLoading(false)}}

async function loadProducts() {
  showLoading(true);

  try {
    // Fetch all products from DummyJSON
    const result = await api.products(0, 0);
    const changes = getProductChanges();

    // Apply locally saved edits and deletions
    let products = (result.products || [])
      .filter(p => !changes.deleted.includes(p.id))
      .map(p => ({
        ...p,
        ...(changes.updated[p.id] || {})
      }));

    // Add locally saved products
    products = [...changes.added, ...products];

    // Apply search
    if (state.query) {
      const query = state.query.toLowerCase();

      products = products.filter(p =>
        p.title?.toLowerCase().includes(query) ||
        p.description?.toLowerCase().includes(query)
      );
    }

    // Apply category filter
    if (state.category) {
      products = products.filter(
        p => p.category === state.category
      );
    }

    // Update total and pagination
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

async function apiRequestCategory(category){const {apiRequest}=await import('./api.js');return apiRequest(`/products/category/${encodeURIComponent(category)}?limit=0`)}
function showLoading(value){$('#productsLoading').classList.toggle('hidden',!value);if(value){$('#productsTable').classList.add('hidden');$('#emptyState').classList.add('hidden');$('#productsError').classList.add('hidden')}}
function renderProducts(){let rows=[...state.products];if(state.sort==='title')rows.sort((a,b)=>a.title.localeCompare(b.title));if(state.sort==='price-asc')rows.sort((a,b)=>a.price-b.price);if(state.sort==='price-desc')rows.sort((a,b)=>b.price-a.price);$('#totalStat').textContent=state.total.toLocaleString();$('#avgStat').textContent=rows.length?money(rows.reduce((s,p)=>s+p.price,0)/rows.length):money(0);$('#stockStat').textContent=rows.filter(p=>p.stock<10).length;$('#productsBody').innerHTML=rows.map(p=>`<tr><td><div class="flex items-center gap-3"><img class="product-img" src="${safe(p.thumbnail||p.images?.[0]||'')}" alt="" onerror="this.style.visibility='hidden'"><div><p class="font-semibold text-slate-800 dark:text-slate-100">${safe(p.title)}</p><p class="text-[10px] text-slate-400">#${p.id}</p></div></div></td><td><span class="pill">${safe(p.category)}</span></td><td class="font-semibold">${money(p.price)}</td><td><span class="pill ${p.stock<10?'stock-low':'stock-good'}">${p.stock} in stock</span></td><td>★ ${Number(p.rating||0).toFixed(1)}</td><td><div class="flex justify-end gap-2">${canEdit()?`<button class="text-indigo-600 font-semibold" data-action="edit" data-id="${p.id}">Edit</button>`:''}${isAdmin()?`<button class="text-rose-600 font-semibold" data-action="delete" data-id="${p.id}">Delete</button>`:''}</div></td></tr>`).join('');$('#productsTable').classList.toggle('hidden',!rows.length);$('#emptyState').classList.toggle('hidden',!!rows.length);$('#pageInfo').textContent=`Showing ${rows.length?state.page*state.limit+1:0}–${state.page*state.limit+rows.length} of ${state.total} products`;$('#pageNumber').textContent=`${state.total?state.page+1:0} / ${Math.max(1,Math.ceil(state.total/state.limit))}`;$('#prevBtn').disabled=state.page===0;$('#nextBtn').disabled=(state.page+1)*state.limit>=state.total;}
function handleProductAction(e){const button=e.target.closest('[data-action]');if(!button)return;const product=state.products.find(p=>p.id===Number(button.dataset.id));if(!product)return;if(button.dataset.action==='edit'&&canEdit())openModal(product);if(button.dataset.action==='delete'&&isAdmin())deleteProduct(product)}
function openModal(product=null){if(!canEdit())return;$('#productForm').reset();$('#productId').value=product?.id||'';$('#modalTitle').textContent=product?'Edit product':'Add product';$('#productTitle').value=product?.title||'';$('#productDescription').value=product?.description||'';$('#productPrice').value=product?.price??'';$('#productStock').value=product?.stock??'';$('#productCategory').value=product?.category||'';$('#productImage').value=product?.thumbnail||'';$('#productModal').classList.remove('hidden')}
function closeModal(){$('#productModal').classList.add('hidden')}
// async function saveProduct(e){e.preventDefault();if(!canEdit())return;const id=$('#productId').value;const payload={title:$('#productTitle').value.trim(),description:$('#productDescription').value.trim(),price:Number($('#productPrice').value),stock:Number($('#productStock').value),category:$('#productCategory').value.trim(),thumbnail:$('#productImage').value.trim()||'https://dummyjson.com/image/400x300'};const button=$('#saveProductBtn');button.disabled=true;button.textContent='Saving…';try{const saved=id?await api.updateProduct(id,payload):await api.addProduct(payload);if(id){state.products=state.products.map(p=>p.id===Number(id)?{...p,...saved}:p);toast('Product updated successfully')}else{state.products=[saved,...state.products];state.total++;toast('Product added successfully')}closeModal();renderProducts()}catch(error){toast(error.message,true)}finally{button.disabled=false;button.textContent='Save product'}}
// async function deleteProduct(product){if(!isAdmin())return;if(!confirm(`Delete “${product.title}”? This action cannot be undone.`))return;try{await api.deleteProduct(product.id);state.products=state.products.filter(p=>p.id!==product.id);state.total=Math.max(0,state.total-1);toast('Product deleted');renderProducts()}catch(error){toast(error.message,true)}}


async function saveProduct(e) {
  e.preventDefault();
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
        p => p.id === Number(id)
      );

      if (existing?._localOnly) {
        changes.added = changes.added.map(p =>
          p.id === Number(id) ? { ...p, ...payload } : p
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



async function deleteProduct(product) {
  if (!isAdmin()) return;

  if (!confirm(`Delete "${product.title}"?`)) return;

  try {
    const changes = getProductChanges();

    if (product._localOnly) {
      changes.added = changes.added.filter(
        p => p.id !== product.id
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

async function loadUsers(){if(!isAdmin())return;$('#usersLoading').classList.remove('hidden');try{const data=await api.users();state.users=data.users||[];$('#usersBody').innerHTML=state.users.map(u=>`<tr><td><div class="flex items-center gap-3"><img src="${safe(u.image)}" class="w-9 h-9 rounded-full bg-slate-100" alt=""><span class="font-semibold">${safe(u.firstName)} ${safe(u.lastName)}</span></div></td><td>${safe(u.email)}</td><td>${safe(u.username)}</td><td><span class="pill role-${safe(u.role)}">${safe(u.role)}</span></td></tr>`).join('')}catch(error){toast(error.message,true)}finally{$('#usersLoading').classList.add('hidden')}}
function switchView(view){if(view==='users'&&!isAdmin())return;$('#productsView').classList.toggle('hidden',view!=='products');$('#usersView').classList.toggle('hidden',view!=='users');$('#pageTitle').textContent=view==='users'?'Team members':'Products';$('#crumb').textContent=$('#pageTitle').textContent;document.querySelectorAll('[data-view]').forEach(b=>b.classList.toggle('active',b.dataset.view===view));$('#sidebar').classList.add('-translate-x-full');$('#sidebarShade').classList.add('hidden');if(view==='users')loadUsers()}
let toastTimer;function toast(message,error=false){$('#toast').textContent=message;$('#toast').classList.remove('hidden','error');if(error)$('#toast').classList.add('error');clearTimeout(toastTimer);toastTimer=setTimeout(()=>$('#toast').classList.add('hidden'),3000)}
init().catch(error=>{console.error(error);toast('Unable to initialize dashboard. Please sign in again.',true)});
