/* =====================================================
   script.js  (used on all four pages)
   Each feature first checks that its elements exist on
   the page, so one file works everywhere.
   ===================================================== */

/* ===== 1. SMALL HELPERS ===== */
const CURRENCY = "GH\u20B5"; // the cedi sign
const qs = (selector, root = document) => root.querySelector(selector);
const qsa = (selector, root = document) => [...root.querySelectorAll(selector)];
const money = (amount) => CURRENCY + amount.toFixed(2);
const isEmail = (text) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(text);
const clampQty = (value) => Math.min(50, Math.max(1, parseInt(value) || 1));

// make an element with text (textContent keeps customer input safe)
function el(tag, text = "", className = "") {
  const node = document.createElement(tag);
  node.textContent = text;
  if (className) node.className = className;
  return node;
}

// small pop-up message at the bottom of the screen
let toastTimer;
function showToast(message) {
  const toast = qs("#toast");
  if (!toast) return;
  toast.textContent = message;
  toast.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { toast.hidden = true; }, 2800);
}

/* ===== 2. FOOTER YEAR ===== */
const yearSpan = qs("#year");
if (yearSpan) yearSpan.textContent = new Date().getFullYear();

/* ===== 3. THE CART (saved in the browser, so it works across pages) ===== */
let cart = loadCart();

function loadCart() {
  try { return JSON.parse(localStorage.getItem("artCart")) || []; }
  catch (error) { return []; }
}

function saveCart() {
  try { localStorage.setItem("artCart", JSON.stringify(cart)); }
  catch (error) { /* storage blocked: the cart still works until the page closes */ }
}

// item = { id, name, options, price, qty, custom, quote }
function addToCart(item) {
  const key = item.id + "|" + item.options;
  const existing = cart.find((line) => line.key === key);
  if (existing) {
    existing.qty = Math.min(50, existing.qty + item.qty);
  } else {
    cart.push({ ...item, key: key });
  }
  saveCart();
  renderCart();
  showToast(item.name + " added to cart");
}

function cartSubtotal() {
  // items that need a quote have no price yet, so they are left out
  return cart.reduce((sum, line) => (line.quote ? sum : sum + line.price * line.qty), 0);
}

function renderCart() {
  const list = qs("#cart-items");
  if (!list) return;
  list.replaceChildren();

  let count = 0;
  cart.forEach((line) => {
    count += line.qty;
    const item = el("li");
    item.append(el("strong", line.name));
    if (line.options) item.append(el("p", line.options, "hint"));
    if (line.custom) item.append(el("p", line.quote ? "Custom order: price after quote" : "Custom order", "hint"));

    const row = el("div", "", "cart-line");
    const minus = el("button", "\u2212"); minus.dataset.action = "minus"; minus.dataset.key = line.key; minus.setAttribute("aria-label", "Decrease quantity");
    const plus = el("button", "+");       plus.dataset.action = "plus";  plus.dataset.key = line.key;  plus.setAttribute("aria-label", "Increase quantity");
    const remove = el("button", "Remove"); remove.dataset.action = "remove"; remove.dataset.key = line.key;
    row.append(minus, el("span", String(line.qty)), plus, remove, el("span", line.quote ? "Quote" : money(line.price * line.qty), "cart-price"));
    item.append(row);
    list.append(item);
  });

  qs("#cart-count").textContent = count;
  qs("#cart-empty").hidden = cart.length > 0;
  qs("#cart-subtotal").textContent = money(cartSubtotal());
}

// plus, minus and remove buttons inside the cart
const cartList = qs("#cart-items");
if (cartList) {
  cartList.addEventListener("click", (event) => {
    const button = event.target.closest("button");
    if (!button) return;
    const line = cart.find((entry) => entry.key === button.dataset.key);
    if (!line) return;
    if (button.dataset.action === "plus") line.qty = Math.min(50, line.qty + 1);
    if (button.dataset.action === "minus") line.qty = Math.max(1, line.qty - 1);
    if (button.dataset.action === "remove") cart = cart.filter((entry) => entry !== line);
    saveCart();
    renderCart();
  });
}

/* ----- open and close the cart drawer ----- */
const drawer = qs("#cart-drawer");
const overlay = qs("#cart-overlay");

function openCart() {
  drawer.classList.add("open");
  drawer.setAttribute("aria-hidden", "false");
  overlay.hidden = false;
}
function closeCart() {
  drawer.classList.remove("open");
  drawer.setAttribute("aria-hidden", "true");
  overlay.hidden = true;
}

if (drawer) {
  qs("#cart-toggle").addEventListener("click", openCart);
  qs("#cart-close").addEventListener("click", closeCart);
  overlay.addEventListener("click", closeCart);
  document.addEventListener("keydown", (event) => { if (event.key === "Escape") closeCart(); });
  qs("#clear-cart").addEventListener("click", () => { cart = []; saveCart(); renderCart(); });
}

/* ===== 4. ADD-TO-CART BUTTONS ON THE PRODUCT CARDS ===== */
qsa(".product-card").forEach((card) => {
  qs(".add-to-cart", card).addEventListener("click", () => {
    const size = qs(".option-size", card);
    const color = qs(".option-color", card);
    const qtyBox = qs(".option-qty", card);

    const details = [];
    if (size) details.push(size.options[size.selectedIndex].text);
    if (color) details.push(color.options[color.selectedIndex].text);

    addToCart({
      id: card.dataset.id,
      name: card.dataset.name,
      options: details.join(" \u00B7 "),
      price: Number(card.dataset.price),
      qty: qtyBox ? clampQty(qtyBox.value) : 1,
      custom: false,
      quote: false
    });
  });
});

/* ===== 5. SEARCH, FILTER AND SORT (shop page) ===== */
const artGrid = qs("#art-grid");
if (artGrid) {
  const searchBox = qs("#art-search");
  const categoryBox = qs("#art-category");
  const sortBox = qs("#art-sort");
  const emptyMessage = qs("#art-empty");
  const originalOrder = qsa(".product-card", artGrid); // remember the starting order

  function updateArt() {
    const words = searchBox.value.trim().toLowerCase();
    const category = categoryBox.value;
    let cards = [...originalOrder];

    if (sortBox.value === "price-low") cards.sort((a, b) => a.dataset.price - b.dataset.price);
    if (sortBox.value === "price-high") cards.sort((a, b) => b.dataset.price - a.dataset.price);
    if (sortBox.value === "name") cards.sort((a, b) => a.dataset.name.localeCompare(b.dataset.name));

    let shown = 0;
    cards.forEach((card) => {
      const matchesWords = card.dataset.name.toLowerCase().includes(words);
      const matchesCategory = category === "all" || card.dataset.category === category;
      card.hidden = !(matchesWords && matchesCategory);
      if (!card.hidden) shown++;
      artGrid.append(card); // moving the card puts it in the new order
    });
    emptyMessage.hidden = shown > 0;
  }

  [searchBox, categoryBox, sortBox].forEach((box) => {
    box.addEventListener("input", updateArt);
  });
}

/* ===== 6. PICK A DESIGN FORM (shop page) ===== */
const pickForm = qs("#pick-design-form");
if (pickForm) {
  const itemBox = qs("#pick-item");
  const sizeBox = qs("#pick-size");
  const colorBox = qs("#pick-color");
  const qtyBox = qs("#pick-qty");
  const priceText = qs("#pick-price");

  function updatePickPrice() {
    const unitPrice = Number(itemBox.options[itemBox.selectedIndex].dataset.price) || 0;
    priceText.textContent = money(unitPrice * clampQty(qtyBox.value));
  }
  itemBox.addEventListener("input", updatePickPrice);
  qtyBox.addEventListener("input", updatePickPrice);

  pickForm.addEventListener("submit", (event) => {
    event.preventDefault();
    const design = qs('input[name="design"]:checked', pickForm);
    const chosenItem = itemBox.options[itemBox.selectedIndex];
    const needsSize = ["tshirt", "hoodie"].includes(itemBox.value);

    if (!design) { showToast("Please choose a design first"); return; }
    if (needsSize && sizeBox.value === "n/a") { showToast("Please choose a size"); return; }

    const itemName = chosenItem.text.split(" (")[0]; // "T-shirt ($25)" becomes "T-shirt"
    addToCart({
      id: "pick-" + design.value + "-" + itemBox.value,
      name: design.dataset.designName + " " + itemName,
      options: [needsSize ? "Size " + sizeBox.value : "", colorBox.options[colorBox.selectedIndex].text].filter(Boolean).join(" \u00B7 "),
      price: Number(chosenItem.dataset.price),
      qty: clampQty(qtyBox.value),
      custom: false,
      quote: false
    });
    pickForm.reset();
    updatePickPrice();
  });
}

/* ===== 7. CUSTOM ORDER FORM (custom order page) ===== */
const customForm = qs("#custom-order-form");
if (customForm) {
  const fileBox = qs("#custom-upload");
  const preview = qs("#custom-preview");
  const message = qs("#custom-message");
  qs("#custom-deadline").min = new Date().toISOString().split("T")[0]; // no dates in the past

  // show a preview of the uploaded picture
  fileBox.addEventListener("change", () => {
    const file = fileBox.files[0];
    preview.hidden = true;
    if (!file) return;
    if (file.size > 10 * 1024 * 1024) {
      message.textContent = "That file is bigger than 10 MB. Please choose a smaller one.";
      fileBox.value = "";
      return;
    }
    message.textContent = "";
    if (file.type.startsWith("image/")) {
      preview.src = URL.createObjectURL(file);
      preview.hidden = false;
    }
  });

  // checks both buttons use before going on
  function customFormIsGood() {
    if (!customForm.reportValidity()) return false; // browser shows what is missing
    if (!isEmail(qs("#custom-email").value.trim())) {
      message.textContent = "Please enter a valid email address.";
      return false;
    }
    if (qs("#custom-description").value.trim().length < 10) {
      message.textContent = "Please describe your idea in a little more detail.";
      return false;
    }
    return true;
  }

  function resetCustomForm() {
    customForm.reset();
    preview.hidden = true;
  }

  // button 1: add the custom item to the cart
  qs("#custom-add-to-cart").addEventListener("click", () => {
    if (!customFormIsGood()) return;
    const typeBox = qs("#custom-item");
    const chosen = typeBox.options[typeBox.selectedIndex];
    const price = Number(chosen.dataset.price);
    const file = fileBox.files[0];

    const details = [
      qs("#custom-item-details").value.trim(),
      qs("#custom-text").value.trim() ? 'Text: "' + qs("#custom-text").value.trim() + '"' : "",
      file ? "File: " + file.name : ""
    ].filter(Boolean).join(" \u00B7 ");

    addToCart({
      id: "custom-" + Date.now(), // every custom order is its own line
      name: "Custom " + chosen.text.split(" (")[0],
      options: details,
      price: price,
      qty: clampQty(qs("#custom-qty").value),
      custom: true,
      quote: price === 0
    });
    message.textContent = file ? "Added to your cart. We will ask you to email the design file after you order." : "Added to your cart.";
    resetCustomForm();
  });

  // button 2: send a quote request
  customForm.addEventListener("submit", (event) => {
    event.preventDefault();
    if (!customFormIsGood()) return;
    message.textContent = "Thank you, " + qs("#custom-name").value.trim() + "! We have your request and will email you a mock-up and price.";
    resetCustomForm();
  });
}

/* ===== 8. CONTACT FORM (about page) ===== */
const contactForm = qs("#contact-form");
if (contactForm) {
  const status = qs("#contact-status");
  contactForm.addEventListener("submit", (event) => {
    event.preventDefault();
    if (qs("#contact-name").value.trim().length < 2) { status.textContent = "Please enter your name."; return; }
    if (!isEmail(qs("#contact-email").value.trim())) { status.textContent = "Please enter a valid email address."; return; }
    if (qs("#contact-message").value.trim().length < 10) { status.textContent = "Your message is a little short. Please add more detail."; return; }
    status.textContent = "Thank you, " + qs("#contact-name").value.trim() + ". Your message has been received.";
    contactForm.reset();
  });
}

/* ===== 9. CHECKOUT ===== */
const checkoutBox = qs("#checkout-modal");
if (checkoutBox) {
  const checkoutForm = qs("#checkout-form");

  qs("#checkout-btn").addEventListener("click", () => {
    if (cart.length === 0) { showToast("Your cart is empty"); return; }
    qs("#checkout-total").textContent = money(cartSubtotal());
    closeCart();
    checkoutBox.showModal();
  });
  qs("#checkout-cancel").addEventListener("click", () => checkoutBox.close());

  checkoutForm.addEventListener("submit", (event) => {
    event.preventDefault();
    const name = qs("#checkout-name").value.trim();
    const phoneDigits = qs("#checkout-phone").value.replace(/\D/g, "");
    if (!isEmail(qs("#checkout-email").value.trim())) { showToast("Please enter a valid email address"); return; }
    if (phoneDigits.length < 9) { showToast("Please enter a valid phone number"); return; }

    cart = [];
    saveCart();
    renderCart();
    checkoutForm.reset();
    checkoutBox.close();
    showToast("Thank you, " + name + "! Your order has been placed.");
  });
}

/* ===== 10. START ===== */
renderCart(); // show any items saved from an earlier visit
