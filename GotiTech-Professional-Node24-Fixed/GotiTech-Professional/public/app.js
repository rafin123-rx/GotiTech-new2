const supabaseUrl = 'https://jormdyfmzreeouekpxmv.supabase.co';
const supabaseKey = 'sb_publishable_eIDFMOqBPIXm_1Rs4v_1Jw_IsicyKN6';

const _supabase = supabase.createClient(supabaseUrl, supabaseKey);

const $ = x => document.getElementById(x);
let cart = JSON.parse(localStorage.getItem("gtcart") || "[]"),
    token = localStorage.getItem("gttoken") || "",
    user = JSON.parse(localStorage.getItem("gtuser") || "null"),
    products = [];

async function api(u, o = {}) {
  o.headers = { "Content-Type": "application/json", ...(token ? { Authorization: "Bearer " + token } : {}) };
  let r = await fetch(u, o), d = await r.json();
  if (!r.ok) throw Error(d.message);
  return d;
}

function toast(m) {
  $("toast").textContent = m;
  $("toast").style.display = "block";
  setTimeout(() => $("toast").style.display = "none", 2500);
}

function show(id) {
  ["home", "shop", "cart", "checkout", "track", "account", "dashboard", "changePassword"].forEach(x => $(x).hidden = x !== id);
  if (id === "shop") render();
  if (id === "cart") cartView();
  if (id === "account") account();
  if (id === "dashboard") dash();
  scrollTo(0, 0);
}

function save() {
  localStorage.setItem("gtcart", JSON.stringify(cart));
  $("count").textContent = cart.reduce((a, x) => a + x.qty, 0);
}

// প্রোডাক্ট কার্ডের ডিজাইন (Supabase columns: title, price, image_url, stock)
function card(p) {
  const imgSrc = p.image_url || 'https://via.placeholder.com/150';
  return `
    <div class="card">
      <div class="pic"><img src="${imgSrc}" alt="${p.title}" style="max-width:100%; height:120px; object-fit:contain;"></div>
      <h3>${p.title}</h3>
      <b>৳${p.price}</b>
      <p>${p.stock} in stock</p>
      <button class="primary" onclick="add(${p.id})">Add to Cart</button>
    </div>
  `;
}

// Supabase থেকে প্রোডাক্ট লোড
async function load() {
  const { data, error } = await _supabase.from('products').select('*');
  if (data && !error) {
    products = data;
    if ($("featured")) $("featured").innerHTML = products.slice(0, 3).map(card).join('');
    render();
    save();
  } else if (error) {
    console.error("Products error:", error);
  }
}

function render() {
  if ($("shopGrid")) $("shopGrid").innerHTML = products.map(card).join("");
}

function add(id) {
  let p = products.find(x => x.id === id);
  if (!p) return;
  let x = cart.find(x => x.id === id);
  if (x) x.qty++;
  else cart.push({ id: p.id, title: p.title, price: p.price, qty: 1 });
  save();
  toast("Added to cart ✓");
}

function cartView() {
  if ($("cartBox")) {
    $("cartBox").innerHTML = cart.length ? cart.map(x => `
      <div class="item">
        <b>${x.title}</b> — ৳${x.price * x.qty}
        <div class="qty">
          <button onclick="qty(${x.id}, -1)">−</button>${x.qty}<button onclick="qty(${x.id}, 1)">+</button>
        </div>
      </div>
    `).join("") : "<p>Your cart is empty.</p>";
  }
}

function qty(id, n) {
  let x = cart.find(x => x.id === id);
  if (!x) return;
  x.qty += n;
  if (x.qty < 1) cart = cart.filter(x => x.id !== id);
  save();
  cartView();
}

// Supabase-এ অর্ডার সেভ
async function order() {
  try {
    const orderData = {
      tracking_id: 'GOTI-' + Math.floor(100000 + Math.random() * 900000),
      customer_name: $("#oname").value,
      phone: $("#ophone").value,
      items: cart,
      total: cart.reduce((a, x) => a + x.price * x.qty, 0),
      status: 'pending'
    };
    
    const { error } = await _supabase.from('orders').insert([orderData]);
    if (error) throw error;

    toast("Order placed successfully!");
    cart = [];
    save();
    cartView();
    show("home");
  } catch (e) { 
    toast(e.message || "Order failed!"); 
  }
}

async function track() {
  try {
    let o = await api(`/api/orders/track?orderId=${$("tid").value}&phone=${$("tphone").value}`);
    $("trackResult").innerHTML = `<div class="item"><b>${o.id}</b><p>Status: <b>${o.status}</b></p><p>Total: ৳${o.total}</p></div>`;
  } catch (e) {
    toast(e.message);
  }
}

function tab(x) { ["login", "signup", "admin"].forEach(y => $(y).hidden = y !== x); }
function toggle(id) { let x = $(id); x.type = x.type === "password" ? "text" : "password"; }
function setAuth(d) { token = d.token; user = d.user; localStorage.setItem("gttoken", token); localStorage.setItem("gtuser", JSON.stringify(user)); }

async function signup() {
  try {
    let d = await api("/api/signup", { method: "POST", body: JSON.stringify({ name: $("sname").value, phone: $("sphone").value, password: $("spass").value }) });
    setAuth(d); toast("Account created ✓"); account();
  } catch (e) { toast(e.message); }
}

async function customerLogin() {
  try {
    let d = await api("/api/customer-login", { method: "POST", body: JSON.stringify({ phone: $("lphone").value, password: $("lpass").value }) });
    setAuth(d); toast("Sign in successful ✓"); account();
  } catch (e) { toast(e.message); }
}

async function adminLogin() {
  try {
    let d = await api("/api/admin-login", { method: "POST", body: JSON.stringify({ phone: $("aphone").value, password: $("apass").value }) });
    show("dashboard");
  } catch (e) { toast(e.message); }
}

async function account() {
  if (!user || user.role === "admin") { $("auth").hidden = false; $("profile").hidden = true; return; }
  $("auth").hidden = true; $("profile").hidden = false;
  try {
    let orders = await api("/api/my-orders");
    $("profile").innerHTML = `<h2>Welcome, ${user.name} 👋</h2><p>${user.phone}</p><h3>My Orders</h3>${orders.length ? orders.map(o => `<div class="item"><b>${o.id}</b> — ${o.status}<br>৳${o.total}</div>`).join("") : "No orders yet."}<button class="primary" onclick="logout()">Sign Out</button>`;
  } catch (e) { toast(e.message); }
}

function logout() { token = ""; user = null; localStorage.removeItem("gttoken"); localStorage.removeItem("gtuser"); toast("Signed out"); account(); }

async function dash() {
  if (user?.role !== "admin") { show("account"); return; }
  try {
    let [s, o] = await Promise.all([api("/api/admin/stats"), api("/api/admin/orders")]);
    $("stats").innerHTML = `<div class="stat">Customers<br><b>${s.customers}</b></div><div class="stat">Orders<br><b>${s.orders}</b></div><div class="stat">Products<br><b>${s.products}</b></div><div class="stat">Sales<br><b>৳${s.sales}</b></div>`;
    $("orders").innerHTML = o.map(x => `<div class="item"><b>${x.id}</b> — ${x.customer_name} — ${x.status}<br>৳${x.total}</div>`).join("") || "No orders yet.";
  } catch (e) { toast(e.message); }
}

load();

function openChangePassword() { if (user?.role !== "admin") { toast("Admin sign in required"); return; } show("changePassword"); }
function closeChangePassword() { show("dashboard"); }

async function changeAdminPassword() {
  const currentPassword = $("currentAdminPass").value, newPassword = $("newAdminPass").value, confirmPassword = $("confirmAdminPass").value;
  if (newPassword !== confirmPassword) { toast("New passwords do not match."); return; }
  try {
    const d = await api("/api/admin/change-password", { method: "POST", body: JSON.stringify({ currentPassword, newPassword }) });
    $("currentAdminPass").value = ""; $("newAdminPass").value = ""; $("confirmAdminPass").value = ""; toast(d.message); show("dashboard");
  } catch (e) { toast(e.message); }
}