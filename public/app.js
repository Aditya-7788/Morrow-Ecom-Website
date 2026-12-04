const money = new Intl.NumberFormat("en-IN", {
  style: "currency",
  currency: "INR",
  maximumFractionDigits: 0,
});
const FREE_SHIPPING_THRESHOLD = 2500;
const SHIPPING_FEE = 99;
const productGrid = document.querySelector("#product-grid");
const filterWrap = document.querySelector("#category-filters");
const cartDrawer = document.querySelector("#cart-drawer");
const cartOverlay = document.querySelector("#cart-overlay");
const cartContent = document.querySelector("#cart-content");
const cart = new Map();
let products = [];
let activeCategory = "All";
let toastTimer;

async function loadProducts() {
  try {
    const response = await fetch("/api/products");
    if (!response.ok) throw new Error("Could not load products.");
    products = await response.json();
    renderFilters();
    renderProducts();
    renderCart();
  } catch {
    productGrid.innerHTML = '<p class="empty-results">We couldn’t load the shop just now. Please refresh to try again.</p>';
  }
}

function renderFilters() {
  const categories = ["All", ...new Set(products.map((product) => product.category))];
  filterWrap.innerHTML = categories.map((category) => `
    <button class="filter-button${category === activeCategory ? " active" : ""}" type="button" data-category="${category}">${category}</button>
  `).join("");
}

function getVisibleProducts() {
  const search = document.querySelector("#search-input").value.trim().toLowerCase();
  const sort = document.querySelector("#sort-select").value;
  const visible = products.filter((product) => {
    const matchesCategory = activeCategory === "All" || product.category === activeCategory;
    const matchesSearch = `${product.name} ${product.category} ${product.color}`.toLowerCase().includes(search);
    return matchesCategory && matchesSearch;
  });
  if (sort === "price-low") visible.sort((a, b) => a.price - b.price);
  if (sort === "price-high") visible.sort((a, b) => b.price - a.price);
  if (sort === "name") visible.sort((a, b) => a.name.localeCompare(b.name));
  return visible;
}

function renderProducts() {
  const visible = getVisibleProducts();
  if (!visible.length) {
    productGrid.innerHTML = '<p class="empty-results">No little treasures found. Try another search.</p>';
    return;
  }
  productGrid.innerHTML = visible.map((product) => `
    <article class="product-card">
      <div class="product-image-wrap">
        <img class="product-image" src="${product.image}" alt="${product.name}" loading="lazy" />
        ${product.badge ? `<span class="product-badge">${product.badge}</span>` : ""}
        <button class="add-button" type="button" data-add="${product.id}">Add to bag — ${money.format(product.price)}</button>
      </div>
      <div class="product-info">
        <div><h3>${product.name}</h3><p class="product-color">${product.color}</p></div>
        <p class="product-price">${money.format(product.price)}</p>
      </div>
    </article>
  `).join("");
}

function cartCount() {
  return [...cart.values()].reduce((total, quantity) => total + quantity, 0);
}

function cartTotals() {
  const subtotal = [...cart.entries()].reduce((total, [id, quantity]) => {
    const product = products.find((item) => item.id === id);
    return total + (product ? product.price * quantity : 0);
  }, 0);
  const shipping = subtotal === 0 || subtotal >= FREE_SHIPPING_THRESHOLD ? 0 : SHIPPING_FEE;
  return { subtotal, shipping, total: subtotal + shipping };
}

function renderCart() {
  const count = cartCount();
  const { subtotal, shipping, total } = cartTotals();
  document.querySelector("#cart-count").textContent = count;
  document.querySelector("#drawer-count").textContent = `(${count})`;

  if (count === 0) {
    cartContent.innerHTML = `
      <div class="cart-empty">
        <span class="empty-icon" aria-hidden="true">m.</span>
        <h3>Your bag is taking a little nap.</h3>
        <p>There’s nothing in here just yet.</p>
        <button type="button" data-continue>Find something lovely</button>
      </div>
    `;
    return;
  }

  const items = [...cart.entries()].map(([id, quantity]) => {
    const product = products.find((item) => item.id === id);
    return `
      <article class="cart-item">
        <img src="${product.image}" alt="" />
        <div class="cart-item-info">
          <div><h3>${product.name}</h3><p>${product.color}</p></div>
          <div class="quantity-control" aria-label="Quantity for ${product.name}">
            <button type="button" data-change="${id}" data-delta="-1" aria-label="Remove one ${product.name}">−</button>
            <span>${quantity}</span>
            <button type="button" data-change="${id}" data-delta="1" aria-label="Add one ${product.name}">+</button>
          </div>
        </div>
        <span class="cart-item-price">${money.format(product.price * quantity)}</span>
      </article>
    `;
  }).join("");

  cartContent.innerHTML = `
    <div class="cart-items">${items}</div>
    <div class="cart-summary">
      <p class="shipping-note">${shipping === 0 ? "Free delivery across India. Lovely." : `You’re ${money.format(FREE_SHIPPING_THRESHOLD - subtotal)} away from free delivery.`}</p>
      <div class="summary-row"><span>Subtotal</span><span>${money.format(subtotal)}</span></div>
      <div class="summary-row"><span>Shipping</span><span>${shipping === 0 ? "Free" : money.format(shipping)}</span></div>
      <div class="summary-row total"><span>Total</span><span>${money.format(total)}</span></div>
      <button class="checkout-button" id="checkout-button" type="button">Continue to checkout</button>
      <p class="checkout-hint">Prices include applicable taxes. Shipping across India.</p>
      <form class="checkout-form" id="checkout-form" hidden>
        <h3>Where should we deliver?</h3>
        <label for="customer-name">Your name</label>
        <input id="customer-name" name="name" autocomplete="name" maxlength="100" required />
        <label for="customer-email">Email address</label>
        <input id="customer-email" name="email" type="email" autocomplete="email" maxlength="254" required />
        <label for="customer-address">Street address</label>
        <input id="customer-address" name="address" autocomplete="street-address" maxlength="200" required />
        <label for="customer-city">City</label>
        <input id="customer-city" name="city" autocomplete="address-level2" maxlength="100" required />
        <label for="customer-state">State or union territory</label>
        <input id="customer-state" name="state" autocomplete="address-level1" maxlength="100" required />
        <label for="customer-pincode">PIN code</label>
        <input id="customer-pincode" name="pincode" inputmode="numeric" pattern="[1-9][0-9]{5}" maxlength="6" autocomplete="postal-code" title="Enter a valid 6-digit Indian PIN code" required />
        <p class="checkout-error" id="checkout-error" aria-live="polite"></p>
        <button type="submit">Place demo order · ${money.format(total)}</button>
      </form>
    </div>
  `;
}

function showToast(message) {
  const toast = document.querySelector("#toast");
  toast.textContent = message;
  toast.classList.add("visible");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toast.classList.remove("visible"), 2300);
}

function openCart() {
  cartDrawer.inert = false;
  cartDrawer.classList.add("open");
  cartDrawer.setAttribute("aria-hidden", "false");
  cartOverlay.hidden = false;
  document.body.classList.add("drawer-open");
  document.querySelector("#close-cart").focus();
}

function closeCart() {
  cartDrawer.classList.remove("open");
  cartDrawer.setAttribute("aria-hidden", "true");
  cartDrawer.inert = true;
  cartOverlay.hidden = true;
  document.body.classList.remove("drawer-open");
  document.querySelector("#open-cart").focus();
}

productGrid.addEventListener("click", (event) => {
  const button = event.target.closest("[data-add]");
  if (!button) return;
  const product = products.find((item) => item.id === button.dataset.add);
  const quantity = cart.get(product.id) || 0;
  if (quantity >= product.stock) {
    showToast("That’s all we have in stock for now.");
    return;
  }
  cart.set(product.id, quantity + 1);
  renderCart();
  showToast(`${product.name} added to your bag.`);
});

filterWrap.addEventListener("click", (event) => {
  const button = event.target.closest("[data-category]");
  if (!button) return;
  activeCategory = button.dataset.category;
  renderFilters();
  renderProducts();
});

document.querySelectorAll("[data-nav-category]").forEach((link) => {
  link.addEventListener("click", () => {
    activeCategory = link.dataset.navCategory;
    renderFilters();
    renderProducts();
  });
});

document.querySelector("#search-input").addEventListener("input", renderProducts);
document.querySelector("#sort-select").addEventListener("change", renderProducts);
document.querySelector("#open-cart").addEventListener("click", openCart);
document.querySelector("#close-cart").addEventListener("click", closeCart);
cartOverlay.addEventListener("click", closeCart);
document.addEventListener("keydown", (event) => {
  if (event.key === "Escape" && cartDrawer.classList.contains("open")) closeCart();
});

cartContent.addEventListener("click", async (event) => {
  const change = event.target.closest("[data-change]");
  if (change) {
    const id = change.dataset.change;
    const next = (cart.get(id) || 0) + Number(change.dataset.delta);
    const product = products.find((item) => item.id === id);
    if (next <= 0) cart.delete(id);
    else if (next <= product.stock) cart.set(id, next);
    else showToast("That’s all we have in stock for now.");
    renderCart();
    return;
  }

  if (event.target.closest("[data-continue]")) {
    closeCart();
    document.querySelector("#shop").scrollIntoView({ behavior: "smooth" });
    return;
  }

  if (event.target.closest("#checkout-button")) {
    const form = document.querySelector("#checkout-form");
    form.hidden = false;
    form.querySelector("input").focus();
  }
});

cartContent.addEventListener("submit", async (event) => {
  if (event.target.id !== "checkout-form") return;
  event.preventDefault();
  const form = event.target;
  const button = form.querySelector("button");
  const errorMessage = document.querySelector("#checkout-error");
  button.disabled = true;
  button.textContent = "Placing your order…";
  errorMessage.textContent = "";
  try {
    const customer = new FormData(form);
    const response = await fetch("/api/orders", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name: customer.get("name"),
        email: customer.get("email"),
        address: customer.get("address"),
        city: customer.get("city"),
        state: customer.get("state"),
        pincode: customer.get("pincode"),
        items: [...cart.entries()].map(([id, quantity]) => ({ id, quantity })),
      }),
    });
    const result = await response.json();
    if (!response.ok) throw new Error(result.error || "We couldn’t place your order.");
    cart.clear();
    renderCart();
    cartContent.innerHTML = `
      <div class="order-success">
        <span class="success-mark" aria-hidden="true">✓</span>
        <h3>That’s a wrap!</h3>
        <p>Your demo order <strong>${result.orderId}</strong> is in.<br />Your total was ${money.format(result.total)}.</p>
        <p>This is a demo checkout — no payment was taken.</p>
        <button type="button" data-continue>Back to the good stuff</button>
      </div>
    `;
    showToast("Your demo order is in!");
  } catch (error) {
    errorMessage.textContent = error.message;
    button.disabled = false;
    button.textContent = "Try placing your order again";
  }
});

document.querySelector("#newsletter-form").addEventListener("submit", (event) => {
  event.preventDefault();
  document.querySelector("#newsletter-message").textContent = "Newsletter sign-up is a demo and hasn’t been saved.";
  event.target.reset();
});

document.querySelector(".hero .button").addEventListener("click", () => {
  activeCategory = "All";
  renderFilters();
  renderProducts();
});

loadProducts();
