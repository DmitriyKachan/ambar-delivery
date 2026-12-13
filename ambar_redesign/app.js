/**
 * AMBAR GASTRO CAFE & DELIVERY — APP CORE LOGIC
 * City: Zaporizhzhia, Ukraine
 * Language: Ukrainian (UA)
 * Data: Full 351 items from ambar.net.ua
 */

// Завжди повертаємо сторінку на самий верх після оновлення або відкриття
if (typeof history !== "undefined" && "scrollRestoration" in history) {
  history.scrollRestoration = "manual";
}
if (typeof window !== "undefined") {
  window.scrollTo(0, 0);
}

// 0. БЕЗПЕКА ТА ЗАХИСТ ВІД XSS
function escapeHtml(str) {
  if (str === null || str === undefined) return "";
  return String(str)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function decodeHtml(str) {
  if (str === null || str === undefined) return "";
  return String(str)
    .replace(/&amp;/g, "&")
    .replace(/&nbsp;/g, " ")
    .replace(/&quot;/g, '"')
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&#39;/g, "'")
    .replace(/&apos;/g, "'");
}

// 1. БАЗА ДАНИХ СТРАВ
const MENU_ITEMS = (typeof FULL_AMBAR_MENU !== "undefined" && Array.isArray(FULL_AMBAR_MENU)) 
  ? FULL_AMBAR_MENU 
  : [];
const MENU_DATA = MENU_ITEMS;

// 2. СТАН ДОДАТКА (STATE)
const AppState = {
  currentCategory: "all",
  searchQuery: "",
  cart: [],
  favorites: [],
  orderType: "delivery", // "delivery" або "pickup" (самовивіз)
  selectedDistrict: "voznesenovsky",
  promoCode: "",
  discountPercent: 0,
  bonusesToUse: 0, // кількість бонусів (₴) для списання на поточне замовлення
  cutleryIncluded: true,
  configuringItem: null,
  visibleLimit: 24, // для плавного завантаження каталогу
  
  // Тарифи районів Запоріжжя
  districts: {
    voznesenovsky: { name: "Вознесенівський (Центр)", minFree: 400, fee: 50 },
    dniprovsky: { name: "Дніпровський / Бородінський", minFree: 500, fee: 60 },
    oleksandrivsky: { name: "Олександрівський", minFree: 450, fee: 55 },
    komunarsky: { name: "Комунарський (Космос)", minFree: 500, fee: 60 },
    khortytsky: { name: "Хортицький (Бабурка)", minFree: 550, fee: 75 },
    zavodsky: { name: "Заводський / Шевченківський", minFree: 550, fee: 75 }
  }
};


// Кошик, вподобання, бонуси та історія існують лише до перезавантаження.
// Старі кеші цієї демоверсії прибираємо за ключами, не відкриваючи їх.
function clearLegacyDemoCache() {
  const retiredKeys = [
    "ambar_all_orders_v1", "ambar_all_orders_v2", "ambar_all_orders_v3",
    "ambar_all_bookings_v1", "ambar_all_bookings_v2", "ambar_all_bookings_v3",
    "ambar_cabinet_v1", "ambar_cabinet_v2", "ambar_cabinet_v3",
    "ambar_orders", "ambar_bookings", "ambar_cabinet_state", "ambar_realtime_bus_v3",
    "ambar_cart_v2", "ambar_favs_v2", "ambar_admin_sound", "ambar_admin_logged"
  ];
  for (const key of retiredKeys) {
    try { localStorage.removeItem(key); } catch {}
    try { sessionStorage.removeItem(key); } catch {}
  }
}

// 3. ВІДМАЛЬОВКА КАТАЛОГУ
function renderMenuGrid() {
  const container = document.getElementById("food-grid-container");
  const countBadge = document.getElementById("catalog-items-count");
  const loadMoreBtn = document.getElementById("load-more-container");
  if (!container) return;

  const filtered = MENU_ITEMS.filter(item => {
    let matchesCategory = false;
    if (AppState.currentCategory === "favorites") {
      matchesCategory = AppState.favorites.includes(item.id);
    } else {
      matchesCategory = AppState.currentCategory === "all" || item.category === AppState.currentCategory;
    }
    const matchesSearch = !AppState.searchQuery || 
      item.name.toLowerCase().includes(AppState.searchQuery.toLowerCase()) ||
      item.description.toLowerCase().includes(AppState.searchQuery.toLowerCase());
    return matchesCategory && matchesSearch;
  });

  if (countBadge) {
    if (AppState.currentCategory === "favorites") {
      countBadge.textContent = `Улюблені страви (${filtered.length})`;
    } else {
      countBadge.textContent = "";
    }
  }

  if (filtered.length === 0) {
    if (AppState.currentCategory === "favorites") {
      container.innerHTML = `
        <div class="col-span-full py-16 text-center text-gray-400">
          <div class="w-16 h-16 rounded-full bg-amber-500/15 text-[#f59e0b] flex items-center justify-center mx-auto mb-3">
            <span class="material-symbols-outlined text-3xl" data-filled="1">favorite</span>
          </div>
          <h3 class="font-heading text-xl text-white font-bold">Список улюблених страв порожній</h3>
          <p class="text-xs max-w-sm mx-auto mt-2 text-gray-400 leading-relaxed">Натискайте на сердечко ❤️ на будь-якій страві в меню, щоб додати її сюди та замовляти в один клік.</p>
          <button data-click="setCategory" class="mt-5 px-6 py-2.5 btn-amber text-xs font-bold uppercase tracking-wider">Перейти до каталогу</button>
        </div>
      `;
    } else {
      container.innerHTML = `
        <div class="col-span-full py-16 text-center text-gray-400">
          <span class="material-symbols-outlined text-5xl mb-2 text-primary-amber">search_off</span>
          <h3 class="font-heading text-xl text-white">Страви не знайдені</h3>
          <p class="text-sm mt-1">Спробуйте змінити пошуковий запит або вибрати іншу категорію</p>
          <button data-click="resetFilters" class="mt-4 px-6 py-2.5 btn-amber text-sm font-bold">Скинути фільтри</button>
        </div>
      `;
    }
    if (loadMoreBtn) loadMoreBtn.classList.add("hidden");
    return;
  }

  // Обмеження відображення для швидкого рендерингу
  const displayedItems = filtered.slice(0, AppState.visibleLimit);

  container.innerHTML = displayedItems.map(item => {
    const isFav = AppState.favorites.includes(item.id);
    const badgeHtml = item.badge 
      ? `<span class="bg-accent-fiery text-white text-[11px] uppercase tracking-wider px-2.5 py-1 rounded-full font-bold shadow-md">${escapeHtml(decodeHtml(item.badge))}</span>` 
      : "";


    return `
      <div class="food-card flex flex-col justify-between overflow-hidden group">
        <div>
          <!-- Фото страви (Оригінал з ambar.net.ua: точний квадрат 1:1, без стискання та обрізання) -->
          <div class="food-image-wrapper aspect-square bg-[#141418] cursor-pointer relative overflow-hidden" data-click="openDishConfigurator" data-id="${escapeHtml(item.id)}">
            <img 
              src="${escapeHtml(item.image)}" 
              alt="${escapeHtml(decodeHtml(item.name))}" 
              loading="lazy"
              data-error="imageFallback"
              class="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
            />
            <div class="food-image-gradient absolute inset-0"></div>

            <!-- Бейджі -->
            <div class="absolute top-3 left-3 flex gap-1.5 items-center">
              ${badgeHtml}
            </div>

            <!-- Кнопка Обраного -->
            <button 
              data-click="toggleFavorite" data-id="${escapeHtml(item.id)}"
              class="absolute top-3 right-3 w-9 h-9 rounded-full bg-black/60 backdrop-blur-md ${isFav ? 'text-[#f59e0b]' : 'text-white/80'} flex items-center justify-center hover:text-[#f59e0b] hover:scale-110 active:scale-95 transition-all cursor-pointer"
              title="${isFav ? 'Видалити з улюблених' : 'Додати в улюблені'}"
            >
              <span class="material-symbols-outlined text-[20px]" data-filled="${isFav ? 1 : 0}">
                favorite
              </span>
            </button>

            <!-- Вага -->
            <div class="absolute bottom-2.5 left-3 text-xs text-gray-300 font-medium">
              <span class="bg-black/70 backdrop-blur-md px-2.5 py-1 rounded-lg border border-white/10 font-semibold">${escapeHtml(decodeHtml(item.weight))}</span>
            </div>
          </div>

          <!-- Опис та назва -->
          <div class="p-4 sm:p-5">
            <span class="text-[10px] font-bold uppercase tracking-wider text-primary-amber block mb-1">${escapeHtml(decodeHtml(item.categoryName || 'Страва ресторану'))}</span>
            <h3 
              class="font-heading text-base font-bold text-white group-hover:text-primary-amber transition-colors cursor-pointer leading-snug line-clamp-2"
              data-click="openDishConfigurator" data-id="${escapeHtml(item.id)}"
            >
              ${escapeHtml(decodeHtml(item.name))}
            </h3>
            <p class="text-xs text-gray-400 mt-2 line-clamp-2 leading-relaxed">
              ${escapeHtml(decodeHtml(item.description))}
            </p>
          </div>
        </div>

        <!-- Нижній блок з ціною та кнопкою -->
        <div class="p-4 sm:p-5 pt-0 flex items-center justify-between mt-auto">
          <div>
            <span class="text-[10px] text-gray-500 uppercase tracking-wider font-semibold block">Вартість</span>
            <div class="flex items-baseline gap-1">
              <span class="font-heading text-xl font-extrabold text-primary-amber">${escapeHtml(item.price)}</span>
              <span class="text-sm font-semibold text-white">₴</span>
            </div>
          </div>

          <button 
            data-click="${item.category === 'pizza' ? 'openDishConfigurator' : 'quickAddToCart'}" data-id="${escapeHtml(item.id)}" 
            class="px-4 py-2.5 btn-amber text-xs font-bold flex items-center gap-1.5 shadow-md active:scale-95 transition-all cursor-pointer"
          >
            <span class="material-symbols-outlined text-base">${item.category === 'pizza' ? 'local_pizza' : 'add_shopping_cart'}</span>
            <span>${item.category === 'pizza' ? 'Обрати розмір' : 'В кошик'}</span>
          </button>
        </div>
      </div>
    `;
  }).join("");

  // Кнопка "Показати ще"
  if (loadMoreBtn) {
    if (filtered.length > AppState.visibleLimit) {
      loadMoreBtn.classList.remove("hidden");
      document.getElementById("load-more-btn-text").textContent = "Показати ще страви";
    } else {
      loadMoreBtn.classList.add("hidden");
    }
  }
}

function loadMoreItems() {
  AppState.visibleLimit += 24;
  renderMenuGrid();
}

// 4. КАТЕГОРІЇ ТА ФІЛЬТРАЦІЯ
function scrollToMenu(categoryKey) {
  if (categoryKey) {
    setCategory(categoryKey);
  }
  
  // Плавна прокрутка до каталогу страв з урахуванням висоти закріпленого хедера
  const target = document.getElementById("menu-categories-nav") || document.getElementById("food-grid-container");
  if (target) {
    const headerOffset = 78;
    const elementPosition = target.getBoundingClientRect().top;
    const offsetPosition = elementPosition + window.pageYOffset - headerOffset;

    window.scrollTo({
      top: Math.max(0, offsetPosition),
      behavior: "smooth"
    });
  }
}

function setCategory(categoryKey) {
  AppState.currentCategory = categoryKey;
  AppState.visibleLimit = 24; // скидаємо ліміт при переході
  
  document.querySelectorAll(".category-pill").forEach(btn => {
    const cat = btn.getAttribute("data-cat");
    if (cat === categoryKey) {
      btn.classList.add("active");
      // Горизонтально центруємо активну категорію в панелі
      try {
        btn.scrollIntoView({ behavior: 'smooth', inline: 'center', block: 'nearest' });
      } catch(e) {}
    } else {
      btn.classList.remove("active");
    }
  });

  renderMenuGrid();
}

function handleSearch(query) {
  AppState.searchQuery = query;
  AppState.visibleLimit = 36;
  
  // Синхронізуємо значення в обох полях пошуку
  const headerField = document.getElementById("header-search-field");
  const mobileField = document.getElementById("mobile-search-input");
  if (headerField && headerField.value !== query) headerField.value = query;
  if (mobileField && mobileField.value !== query) mobileField.value = query;

  renderMenuGrid();
}

function openHeaderSearch() {
  const overlay = document.getElementById("header-search-expanded");
  const field = document.getElementById("header-search-field");
  if (overlay && field) {
    overlay.classList.remove("hidden");
    field.value = AppState.searchQuery || "";
    setTimeout(() => field.focus(), 60);
  }
}

function clearAndCloseHeaderSearch() {
  const overlay = document.getElementById("header-search-expanded");
  const field = document.getElementById("header-search-field");
  if (overlay) overlay.classList.add("hidden");
  if (field) field.value = "";
  handleSearch("");
}

function resetFilters() {
  AppState.searchQuery = "";
  const headerField = document.getElementById("header-search-field");
  const mobileField = document.getElementById("mobile-search-input");
  if (headerField) headerField.value = "";
  if (mobileField) mobileField.value = "";
  setCategory("all");
}

document.addEventListener("keydown", (e) => {
  if (e.key === "Escape") {
    clearAndCloseHeaderSearch();
    closeDishConfigurator();
    closeTableBookingModal();
  }
});

// 5. МОДАЛЬНЕ ВІКНО СТРАВИ (ТОЧНА ВІДПОВІДНІСТЬ ОРИГІНАЛЬНОМУ САЙТУ AMBAR.NET.UA)
function openDishConfigurator(itemId) {
  const item = MENU_ITEMS.find(i => i.id === itemId);
  if (!item) return;

  // Тільки для піци в оригінальному меню передбачено вибір розміру: 30 см та 41 см (+100 ₴)
  let availableSizes = [];
  let defaultSize = null;

  if (item.category === "pizza") {
    availableSizes = [
      { name: "30 см", price: item.price, default: true },
      { name: "41 см", price: item.price + 100 }
    ];
    defaultSize = availableSizes[0];
  }

  AppState.configuringItem = {
    ...item,
    availableSizes: availableSizes,
    currentSize: defaultSize,
    quantity: 1
  };

  renderConfiguratorModal();
  
  const modal = document.getElementById("dish-configurator-modal");
  const backdrop = document.getElementById("modal-backdrop");
  if (modal && backdrop) {
    backdrop.classList.remove("hidden");
    modal.classList.remove("hidden");
  }
}

function closeDishConfigurator() {
  const modal = document.getElementById("dish-configurator-modal");
  const backdrop = document.getElementById("modal-backdrop");
  if (modal && backdrop) {
    backdrop.classList.add("hidden");
    modal.classList.add("hidden");
  }
  AppState.configuringItem = null;
}

function renderConfiguratorModal() {
  const item = AppState.configuringItem;
  if (!item) return;

  const currentPrice = calculateConfiguredPrice();

  document.getElementById("modal-dish-title").textContent = decodeHtml(item.name);
  document.getElementById("modal-dish-desc").textContent = decodeHtml(item.description);
  
  const fallbackImg = "assets/original_logo_sq.png";
  const imgEl = document.getElementById("modal-dish-image");
  imgEl.src = item.image;
  imgEl.onerror = () => { imgEl.onerror = null; imgEl.src = fallbackImg; };

  const imgBlurEl = document.getElementById("modal-dish-image-blur");
  if (imgBlurEl) {
    imgBlurEl.src = item.image;
    imgBlurEl.onerror = () => { imgBlurEl.onerror = null; imgBlurEl.src = fallbackImg; };
  }

  // Точна грамовка з оригінального сайту
  const weightEl = document.getElementById("modal-dish-weight");
  if (item.category === "pizza") {
    weightEl.textContent = item.currentSize ? item.currentSize.name : "30 см";
  } else {
    weightEl.textContent = item.weight || "1 порція";
  }

  document.getElementById("modal-add-btn-price").textContent = `${currentPrice} ₴`;

  // Секція розмірів піци (тільки для піци 30 см та 41 см згідно з ambar.net.ua)
  const sizesContainer = document.getElementById("modal-sizes-section");
  const sizesGrid = document.getElementById("modal-sizes-grid");

  if (item.category === "pizza" && item.availableSizes && item.availableSizes.length > 0) {
    sizesContainer.classList.remove("hidden");
    sizesGrid.innerHTML = item.availableSizes.map(size => {
      const isSelected = item.currentSize && item.currentSize.name === size.name;
      return `
        <button 
          type="button"
          data-click="selectModalSize" data-id="${escapeHtml(size.name)}"
          class="p-2.5 sm:p-3 rounded-xl border transition-all text-left flex items-center justify-between relative cursor-pointer ${
            isSelected 
              ? "border-[#f59e0b] bg-[#f59e0b]/15 text-white font-bold ring-1 ring-[#f59e0b] shadow-md shadow-amber-500/10" 
              : "border-white/10 bg-[#202026] text-gray-300 hover:text-white hover:border-white/20"
          }"
        >
          <div class="flex items-center gap-1.5 min-w-0">
            <span class="material-symbols-outlined text-sm ${isSelected ? "text-[#f59e0b]" : "text-gray-500"}">${isSelected ? "radio_button_checked" : "radio_button_unchecked"}</span>
            <span class="text-xs font-bold text-white truncate">${escapeHtml(decodeHtml(size.name))}</span>
          </div>
          <span class="text-xs font-extrabold text-[#f59e0b] shrink-0 ml-1.5">${escapeHtml(size.price)} ₴</span>
        </button>
      `;
    }).join("");
  } else {
    sizesContainer.classList.add("hidden");
  }

  // Оновлюємо лічильник
  document.getElementById("modal-qty-count").textContent = item.quantity;
}

function selectModalSize(sizeName) {
  if (!AppState.configuringItem) return;
  const match = AppState.configuringItem.availableSizes.find(s => s.name === sizeName);
  if (!match) return;
  AppState.configuringItem.currentSize = match;
  renderConfiguratorModal();
}

function changeModalQty(delta) {
  if (!AppState.configuringItem) return;
  const newQty = AppState.configuringItem.quantity + delta;
  if (newQty >= 1 && newQty <= 20) {
    AppState.configuringItem.quantity = newQty;
    renderConfiguratorModal();
  }
}

function calculateConfiguredPrice() {
  const item = AppState.configuringItem;
  if (!item) return 0;
  const base = item.currentSize ? item.currentSize.price : item.price;
  return base * item.quantity;
}

function addConfiguredItemToCart() {
  const item = AppState.configuringItem;
  if (!item) return;

  const basePrice = item.currentSize ? item.currentSize.price : item.price;

  const cartEntry = {
    cartId: `c_${Date.now()}_${Math.random().toString(36).substr(2, 4)}`,
    id: item.id,
    name: item.name,
    basePrice: basePrice,
    price: basePrice,
    quantity: item.quantity,
    image: item.image,
    weight: item.category === "pizza" && item.currentSize ? item.currentSize.name : item.weight,
    size: item.category === "pizza" && item.currentSize ? item.currentSize.name : null
  };

  AppState.cart.push(cartEntry);

  updateCartUI();
  closeDishConfigurator();
  showToast(`«${item.name}» додано до кошика!`);
}

// 6. ШВИДКЕ ДОДАВАННЯ В КОШИК
function quickAddToCart(itemId) {
  const item = MENU_ITEMS.find(i => i.id === itemId);
  if (!item) return;

  // Якщо це піца, відкриваємо вибір розміру (30 см або 41 см)
  if (item.category === "pizza") {
    openDishConfigurator(itemId);
    return;
  }

  const existing = AppState.cart.find(c => c.id === itemId && !c.size);
  if (existing) {
    existing.quantity += 1;
  } else {
    AppState.cart.push({
      cartId: `c_${Date.now()}_${Math.random().toString(36).substr(2, 4)}`,
      id: item.id,
      name: item.name,
      price: item.price,
      quantity: 1,
      image: item.image,
      weight: item.weight,
      size: null
    });
  }

  updateCartUI();
  showToast(`«${item.name}» додано до кошика!`);
}

// 7. КОШИК ТА ОФОРМЛЕННЯ
function updateCartUI() {
  const totalItems = AppState.cart.reduce((acc, item) => acc + item.quantity, 0);
  const subtotal = AppState.cart.reduce((acc, item) => acc + (item.price * item.quantity), 0);
  
  // Оновлюємо бейджі кошика
  const badges = document.querySelectorAll(".cart-badge-count");
  badges.forEach(b => {
    b.textContent = totalItems;
    if (totalItems > 0) {
      b.classList.remove("hidden");
    } else {
      b.classList.add("hidden");
    }
  });

  // Плаваючий міні-кошик
  const floatingBar = document.getElementById("floating-cart-bar");
  if (floatingBar) {
    if (totalItems > 0) {
      floatingBar.classList.remove("hidden");
      document.getElementById("floating-cart-count").textContent = `${totalItems} ${getDeclension(totalItems, ['страва', 'страви', 'страв'])}`;
      document.getElementById("floating-cart-total").textContent = `${subtotal} ₴`;
    } else {
      floatingBar.classList.add("hidden");
    }
  }

  renderCartDrawer();
}

function renderCartDrawer() {
  const itemsContainer = document.getElementById("drawer-cart-items");
  const emptyState = document.getElementById("drawer-empty-cart");
  const checkoutSection = document.getElementById("drawer-checkout-section");
  const recContainer = document.getElementById("drawer-cart-recommendations");

  if (!itemsContainer) return;

  if (AppState.cart.length === 0) {
    emptyState.classList.remove("hidden");
    itemsContainer.innerHTML = "";
    checkoutSection.classList.add("hidden");
    if (recContainer) recContainer.classList.add("hidden");
    return;
  }

  emptyState.classList.add("hidden");
  checkoutSection.classList.remove("hidden");

  itemsContainer.innerHTML = AppState.cart.map(item => {
    return `
      <div class="p-3.5 rounded-2xl bg-[#1c1c22] border border-white/5 flex gap-3.5 items-start">
        <img src="${escapeHtml(item.image)}" alt="${escapeHtml(decodeHtml(item.name))}" data-error="imageFallback" class="w-16 h-16 rounded-xl object-cover shrink-0 mt-0.5" />
        
        <div class="flex-1 min-w-0">
          <h4 class="font-heading text-sm font-bold text-white leading-snug break-words">${escapeHtml(decodeHtml(item.name))}</h4>
          
          <!-- Точна вага або розмір з оригінального сайту ресторану «Амбар» -->
          <div class="flex items-center gap-1.5 mt-1.5">
            ${item.size 
              ? `<span class="inline-flex items-center text-[10px] bg-[#262630] text-[#f59e0b] px-2 py-0.5 rounded-md font-bold border border-[#f59e0b]/30">🍕 Розмір: ${escapeHtml(decodeHtml(item.size))}</span>`
              : (item.weight ? `<span class="inline-flex items-center text-[10px] bg-[#262630] text-gray-300 px-2 py-0.5 rounded-md font-medium border border-white/10">⚖️ ${escapeHtml(decodeHtml(item.weight))}</span>` : "")
            }
          </div>

          <div class="flex items-baseline gap-1 mt-2.5">
            <span class="font-heading text-base font-extrabold text-primary-amber">${item.price * item.quantity}</span>
            <span class="text-xs font-bold text-white">₴</span>
            ${item.quantity > 1 ? `<span class="text-[10px] text-gray-400 ml-1">(${escapeHtml(item.price)} ₴/шт)</span>` : ""}
          </div>
        </div>

        <!-- Кнопки +/- та видалити -->
        <div class="flex flex-col items-end gap-2 shrink-0">
          <button data-click="removeCartItem" data-id="${escapeHtml(item.cartId)}" class="text-gray-500 hover:text-accent-fiery p-1 transition-colors" title="Видалити">
            <span class="material-symbols-outlined text-[18px]">delete</span>
          </button>
          <div class="flex items-center gap-1 bg-[#26262e] rounded-full p-1 border border-white/10">
            <button data-click="changeCartItemQty_minus1" data-id="${escapeHtml(item.cartId)}" class="w-6 h-6 rounded-full flex items-center justify-center text-gray-300 hover:text-white active:scale-95 text-xs font-bold">−</button>
            <span class="text-xs font-bold text-white px-1.5">${escapeHtml(item.quantity)}</span>
            <button data-click="changeCartItemQty_1" data-id="${escapeHtml(item.cartId)}" class="w-6 h-6 rounded-full flex items-center justify-center text-gray-300 hover:text-white active:scale-95 text-xs font-bold">+</button>
          </div>
        </div>
      </div>
    `;
  }).join("");

  renderCartRecommendations();
  recalculateOrderTotals();
}

// -------------------------------------------------------------------------
// РОЗУМНІ РЕКОМЕНДАЦІЇ ДОДАТКОВИХ СТРАВ У КОШИКУ З ОРИГІНАЛЬНОГО МЕНЮ «АМБАР»
// -------------------------------------------------------------------------
// РОЗУМНІ РЕКОМЕНДАЦІЇ СТРАВ ТА ОХОЛОДЖЕНИХ НАПОЇВ У КОШИКУ «АМБАР»
// -------------------------------------------------------------------------
function getCartDishRecommendations(cart) {
  if (!cart || cart.length === 0) return [];

  const itemsList = (typeof MENU_ITEMS !== "undefined" && Array.isArray(MENU_ITEMS) && MENU_ITEMS.length > 0)
    ? MENU_ITEMS 
    : ((typeof FULL_AMBAR_MENU !== "undefined" && Array.isArray(FULL_AMBAR_MENU)) ? FULL_AMBAR_MENU : []);
  if (!itemsList || itemsList.length === 0) return [];

  const inCartIds = new Set(cart.map(c => String(c.id)));
  const inCartNames = new Set(cart.map(c => (c.name || "").toLowerCase().trim()));
  const inCartCategories = new Set(cart.map(c => c.category));

  // Пріоритет споріднених категорій страв (без напоїв)
  let targetCategories = [];
  if (inCartCategories.has("mangal") || inCartCategories.has("burgers")) {
    targetCategories = ["zakuski", "salaty", "deserty", "pizza"];
  } else if (inCartCategories.has("pizza")) {
    targetCategories = ["zakuski", "salaty", "deserty", "mangal"];
  } else if (inCartCategories.has("sushi") || inCartCategories.has("setu")) {
    targetCategories = ["sushi", "wok", "zakuski", "deserty"];
  } else if (inCartCategories.has("wok") || inCartCategories.has("supov")) {
    targetCategories = ["salaty", "zakuski", "pizza", "deserty"];
  } else {
    targetCategories = ["zakuski", "pizza", "salaty", "deserty", "mangal"];
  }

  // Фірмові улюблені страви гостей «Амбар»
  const popularFavorites = [
    "Сырные наггетсы", "Куриные наггетсы", "Картофель по-селянски",
    "Салат Цезарь с курицей и беконом", "Салат Цезарь с креветками",
    "Чизкейк Дубайский шоколад", "Торт Три шоколада", "Фисташко-малиновый торт",
    "Пицца BBQ", "Пицца  гавайская", "Стейк из индейки гриль", "Паста Карбонара"
  ];

  const dishes = [];
  const addedIds = new Set();
  const addedNames = new Set();

  for (const cat of targetCategories) {
    if (dishes.length >= 2) break;

    const catDishes = itemsList.filter(d => 
      d.category === cat && 
      d.category !== "napitki" &&
      !inCartIds.has(String(d.id)) && 
      !addedIds.has(String(d.id)) &&
      !inCartNames.has(d.name.toLowerCase().trim()) &&
      !addedNames.has(d.name.toLowerCase().trim())
    );

    if (catDishes.length > 0) {
      let best = catDishes.find(d => popularFavorites.some(name => d.name.includes(name)));
      if (!best) best = catDishes.find(d => d.badge && d.badge.length > 0);
      if (!best) best = catDishes[0];

      dishes.push(best);
      addedIds.add(String(best.id));
      addedNames.add(best.name.toLowerCase().trim());
    }
  }

  if (dishes.length < 2) {
    const remaining = itemsList.filter(d => 
      d.category !== "napitki" &&
      !inCartIds.has(String(d.id)) && 
      !addedIds.has(String(d.id)) &&
      !inCartNames.has(d.name.toLowerCase().trim()) &&
      !addedNames.has(d.name.toLowerCase().trim()) &&
      (d.badge || popularFavorites.some(name => d.name.includes(name)))
    );
    for (const d of remaining) {
      if (dishes.length >= 2) break;
      dishes.push(d);
      addedIds.add(String(d.id));
      addedNames.add(d.name.toLowerCase().trim());
    }
  }

  return dishes.slice(0, 2);
}

function getCartDrinkRecommendations(cart) {
  if (!cart || cart.length === 0) return [];

  const itemsList = (typeof MENU_ITEMS !== "undefined" && Array.isArray(MENU_ITEMS) && MENU_ITEMS.length > 0)
    ? MENU_ITEMS 
    : ((typeof FULL_AMBAR_MENU !== "undefined" && Array.isArray(FULL_AMBAR_MENU)) ? FULL_AMBAR_MENU : []);
  if (!itemsList || itemsList.length === 0) return [];

  const inCartIds = new Set(cart.map(c => String(c.id)));
  const inCartNames = new Set(cart.map(c => (c.name || "").toLowerCase().trim()));

  // Всі прохолодні напої ресторану «Амбар»
  const availableDrinks = itemsList.filter(d => 
    (d.category === "napitki" || (d.categoryName && d.categoryName.toLowerCase().includes("напої"))) && 
    !inCartIds.has(String(d.id)) &&
    !inCartNames.has(d.name.toLowerCase().trim())
  );

  // Пріоритетний порядок популярних напоїв ресторану
  const popularDrinksPriority = [
    "Фанта апельсин 0.500",
    "Спрайт 0.500",
    "Сок Rich яблочный",
    "Сок Rich вишня нектар",
    "Сок Rich экзотик",
    "Сок Rich томатный",
    "Пиво  Сarlsberg Non-Alcoholis",
    "Пиво Corona Extra 0,33л.",
    "Пиво Pilsner Craft",
    "Пиво Ополье Жигулевское"
  ];

  const sortedDrinks = [...availableDrinks].sort((a, b) => {
    const idxA = popularDrinksPriority.findIndex(name => a.name.includes(name));
    const idxB = popularDrinksPriority.findIndex(name => b.name.includes(name));
    const scoreA = idxA !== -1 ? idxA : 999;
    const scoreB = idxB !== -1 ? idxB : 999;
    return scoreA - scoreB;
  });

  return sortedDrinks.slice(0, 2);
}

function renderCartRecommendations() {
  const recContainer = document.getElementById("drawer-cart-recommendations");
  const dishesListContainer = document.getElementById("drawer-recommendations-list");
  const drinksListContainer = document.getElementById("drawer-drinks-recommendations-list");
  const dishesSection = document.getElementById("drawer-dishes-recommendations-section");
  const drinksSection = document.getElementById("drawer-drinks-recommendations-section");

  if (!recContainer) return;

  if (AppState.cart.length === 0) {
    recContainer.classList.add("hidden");
    if (dishesListContainer) dishesListContainer.innerHTML = "";
    if (drinksListContainer) drinksListContainer.innerHTML = "";
    return;
  }

  const dishes = getCartDishRecommendations(AppState.cart);
  const drinks = getCartDrinkRecommendations(AppState.cart);

  if (dishes.length === 0 && drinks.length === 0) {
    recContainer.classList.add("hidden");
    return;
  }

  recContainer.classList.remove("hidden");

  // 1. Блок страв
  if (dishesListContainer && dishesSection) {
    if (dishes.length > 0) {
      dishesSection.classList.remove("hidden");
      dishesListContainer.innerHTML = dishes.map(dish => {
        const isPizza = dish.category === "pizza";
        return `
          <div class="p-2.5 rounded-2xl bg-[#181820] border border-white/5 hover:border-[#f59e0b]/30 flex flex-col justify-between transition-all group shadow-sm">
            <div>
              <div 
                class="relative w-full h-24 rounded-xl overflow-hidden mb-2 bg-[#121216] cursor-pointer"
                data-click="openDishConfigurator" data-id="${escapeHtml(dish.id)}"
                title="Детальніше про страву"
              >
                <img 
                  src="${escapeHtml(dish.image || 'assets/original_logo_sq.png')}" 
                  alt="${escapeHtml(dish.name)}" 
                  class="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300" 
                  data-error="imageFallback" 
                />
                ${dish.badge ? `<span class="absolute top-1.5 left-1.5 text-[9px] font-bold bg-[#f59e0b] text-black px-1.5 py-0.5 rounded-md shadow-sm">${escapeHtml(dish.badge)}</span>` : ""}
              </div>
              
              <h5 
                class="font-heading text-xs font-bold text-white line-clamp-1 group-hover:text-[#f59e0b] transition-colors cursor-pointer"
                data-click="openDishConfigurator" data-id="${escapeHtml(dish.id)}"
                title="${escapeHtml(dish.name)}"
              >
                ${escapeHtml(dish.name)}
              </h5>
              <p class="text-[10px] text-gray-400 truncate mt-0.5">${dish.weight ? escapeHtml(dish.weight) : (isPizza ? '30 см / 41 см' : 'Страва ресторану')}</p>
            </div>

            <div class="flex items-center justify-between gap-1 mt-2.5 pt-2 border-t border-white/5">
              <span class="font-heading font-extrabold text-xs text-[#f59e0b] whitespace-nowrap">${escapeHtml(dish.price)} ₴</span>
              <button 
                type="button"
                data-click="quickAddToCart" data-id="${escapeHtml(dish.id)}"
                class="px-2.5 py-1 rounded-lg bg-[#f59e0b] hover:bg-[#fbbf24] active:scale-95 text-black font-heading font-bold text-[10px] transition-all flex items-center gap-0.5 cursor-pointer shadow-sm whitespace-nowrap"
                title="Додати страву до замовлення"
              >
                <span class="material-symbols-outlined text-xs">add</span>
                <span>+ Додати</span>
              </button>
            </div>
          </div>
        `;
      }).join("");
    } else {
      dishesSection.classList.add("hidden");
    }
  }

  // 2. Блок охолоджених напоїв
  if (drinksListContainer && drinksSection) {
    if (drinks.length > 0) {
      drinksSection.classList.remove("hidden");
      drinksListContainer.innerHTML = drinks.map(drink => {
        return `
          <div class="p-2.5 rounded-2xl bg-[#181820] border border-white/5 hover:border-[#f59e0b]/30 flex flex-col justify-between transition-all group shadow-sm">
            <div>
              <div 
                class="relative w-full h-24 rounded-xl overflow-hidden mb-2 bg-[#121216] flex items-center justify-center cursor-pointer"
                data-click="quickAddToCart" data-id="${escapeHtml(drink.id)}"
                title="Додати ${escapeHtml(drink.name)} до замовлення"
              >
                <img 
                  src="${escapeHtml(drink.image || 'assets/original_logo_sq.png')}" 
                  alt="${escapeHtml(drink.name)}" 
                  class="w-full h-full object-contain p-1.5 group-hover:scale-110 transition-transform duration-300" 
                  data-error="imageFallback" 
                />
                ${drink.badge ? `<span class="absolute top-1.5 left-1.5 text-[9px] font-bold bg-[#f59e0b] text-black px-1.5 py-0.5 rounded-md shadow-sm">${escapeHtml(drink.badge)}</span>` : ""}
                <span class="absolute bottom-1 right-1.5 text-[9px] font-bold bg-black/70 text-gray-300 px-1.5 py-0.5 rounded-md backdrop-blur-sm">
                  ${escapeHtml(drink.weight || "0.5 л")}
                </span>
              </div>
              
              <h5 
                class="font-heading text-xs font-bold text-white line-clamp-1 group-hover:text-[#f59e0b] transition-colors cursor-pointer"
                data-click="quickAddToCart" data-id="${escapeHtml(drink.id)}"
                title="${escapeHtml(drink.name)}"
              >
                ${escapeHtml(drink.name)}
              </h5>
              <p class="text-[10px] text-gray-400 truncate mt-0.5">Охолоджений напій</p>
            </div>

            <div class="flex items-center justify-between gap-1 mt-2 pt-2 border-t border-white/5">
              <span class="font-heading font-extrabold text-xs text-[#f59e0b] whitespace-nowrap">${escapeHtml(drink.price)} ₴</span>
              <button 
                type="button"
                data-click="quickAddToCart" data-id="${escapeHtml(drink.id)}"
                class="px-2.5 py-1 rounded-lg bg-[#f59e0b] hover:bg-[#fbbf24] active:scale-95 text-black font-heading font-bold text-[10px] transition-all flex items-center gap-0.5 cursor-pointer shadow-sm whitespace-nowrap"
                title="Додати напій до замовлення"
              >
                <span class="material-symbols-outlined text-xs">add</span>
                <span>+ Напій</span>
              </button>
            </div>
          </div>
        `;
      }).join("");
    } else {
      drinksSection.classList.add("hidden");
    }
  }
}

function changeCartItemQty(cartId, delta) {
  const item = AppState.cart.find(c => c.cartId === cartId);
  if (!item) return;

  item.quantity += delta;
  if (item.quantity <= 0) {
    AppState.cart = AppState.cart.filter(c => c.cartId !== cartId);
  }

  updateCartUI();
}

function removeCartItem(cartId) {
  AppState.cart = AppState.cart.filter(c => c.cartId !== cartId);

  updateCartUI();
}

function setOrderType(type) {
  AppState.orderType = (type === "pickup") ? "pickup" : "delivery";

  const btnDelivery = document.getElementById("btn-order-type-delivery");
  const btnPickup = document.getElementById("btn-order-type-pickup");
  const badge = document.getElementById("order-type-badge");
  const deliveryAddressBlock = document.getElementById("delivery-address-block");
  const pickupInfoBox = document.getElementById("pickup-info-box");
  const paymentOptionsDelivery = document.getElementById("payment-options-delivery");
  const paymentOptionsPickup = document.getElementById("payment-options-pickup");

  if (AppState.orderType === "pickup") {
    if (btnPickup) {
      btnPickup.className = "py-2 rounded-lg bg-[#f59e0b] text-black transition-all flex items-center justify-center gap-1.5 cursor-pointer shadow-sm font-bold";
    }
    if (btnDelivery) {
      btnDelivery.className = "py-2 rounded-lg text-gray-400 hover:text-white transition-all flex items-center justify-center gap-1.5 cursor-pointer font-bold";
    }
    if (badge) {
      badge.textContent = "🏪 Самовивіз";
      badge.className = "text-[10px] font-bold text-amber-400 bg-amber-500/10 border border-amber-500/30 px-2.5 py-0.5 rounded-full";
    }
    if (deliveryAddressBlock) deliveryAddressBlock.classList.add("hidden");
    if (pickupInfoBox) pickupInfoBox.classList.remove("hidden");

    // Перемикаємо методи оплати для самовивозу
    if (paymentOptionsDelivery) paymentOptionsDelivery.classList.add("hidden");
    if (paymentOptionsPickup) {
      paymentOptionsPickup.classList.remove("hidden");
      const firstPickupRadio = paymentOptionsPickup.querySelector('input[type="radio"]');
      if (firstPickupRadio) firstPickupRadio.checked = true;
    }
  } else {
    if (btnDelivery) {
      btnDelivery.className = "py-2 rounded-lg bg-[#f59e0b] text-black transition-all flex items-center justify-center gap-1.5 cursor-pointer shadow-sm font-bold";
    }
    if (btnPickup) {
      btnPickup.className = "py-2 rounded-lg text-gray-400 hover:text-white transition-all flex items-center justify-center gap-1.5 cursor-pointer font-bold";
    }
    if (badge) {
      badge.textContent = "🛵 Доставка";
      badge.className = "text-[10px] font-bold text-sky-400 bg-sky-500/10 border border-sky-500/30 px-2.5 py-0.5 rounded-full";
    }
    if (deliveryAddressBlock) deliveryAddressBlock.classList.remove("hidden");
    if (pickupInfoBox) pickupInfoBox.classList.add("hidden");

    // Перемикаємо методи оплати для кур'єрської доставки
    if (paymentOptionsPickup) paymentOptionsPickup.classList.add("hidden");
    if (paymentOptionsDelivery) {
      paymentOptionsDelivery.classList.remove("hidden");
      const firstDelivRadio = paymentOptionsDelivery.querySelector('input[type="radio"]');
      if (firstDelivRadio) firstDelivRadio.checked = true;
    }
  }

  recalculateOrderTotals();
}

function recalculateOrderTotals() {
  const isPickup = AppState.orderType === "pickup";
  const subtotal = AppState.cart.reduce((acc, item) => acc + (item.price * item.quantity), 0);
  const districtInfo = AppState.districts[AppState.selectedDistrict] || AppState.districts.voznesenovsky;
  
  const isFreeDelivery = subtotal >= districtInfo.minFree;
  const deliveryFee = isPickup ? 0 : (isFreeDelivery ? 0 : districtInfo.fee);

  // Знижка за промокодом
  const discountAmount = Math.round(subtotal * (AppState.discountPercent / 100));
  const foodTotalAfterPromo = Math.max(0, subtotal - discountAmount);

  // Бонусний рахунок користувача (закриття дір: тільки валідні невід'ємні цілі числа)
  const userAvailableBonuses = (typeof CabinetState !== "undefined" && CabinetState.user && typeof CabinetState.user.bonuses === "number")
    ? Math.max(0, Math.floor(CabinetState.user.bonuses))
    : 0;

  // Максимум бонусів, які можна списати:
  // Бонуси покривають до 100% вартості страв (foodTotalAfterPromo), але не покривають платну доставку
  const maxBonusesAllowed = Math.min(userAvailableBonuses, foodTotalAfterPromo);

  // Валідація кількості бонусів до списання
  if (typeof AppState.bonusesToUse !== "number" || isNaN(AppState.bonusesToUse) || AppState.bonusesToUse < 0) {
    AppState.bonusesToUse = 0;
  }
  if (AppState.bonusesToUse > maxBonusesAllowed) {
    AppState.bonusesToUse = maxBonusesAllowed;
  }

  const bonusesUsed = AppState.bonusesToUse;

  // Фінальна сума до сплати
  const finalTotal = Math.max(0, foodTotalAfterPromo - bonusesUsed + deliveryFee);

  // Прогнозований 5% кешбек нараховується лише на реально сплачену грошима суму страв
  const payableFoodAmount = Math.max(0, foodTotalAfterPromo - bonusesUsed);
  const projectedCashback = Math.round(payableFoodAmount * 0.05);

  const subtotalEl = document.getElementById("summary-subtotal");
  const deliveryEl = document.getElementById("summary-delivery");
  const discountRow = document.getElementById("summary-discount-row");
  const discountValEl = document.getElementById("summary-discount-value");
  const bonusRow = document.getElementById("summary-bonus-row");
  const bonusValEl = document.getElementById("summary-bonus-value");
  const totalEl = document.getElementById("summary-total");
  const freeThresholdEl = document.getElementById("free-delivery-threshold");
  const zoneNameEl = document.getElementById("detected-zone-name");
  const zoneTariffEl = document.getElementById("detected-zone-tariff");

  // Оновлення блоку бонусів
  const bonusBalanceEl = document.getElementById("checkout-available-bonuses");
  const bonusMaxEl = document.getElementById("checkout-max-bonuses");
  const bonusInputEl = document.getElementById("checkout-bonus-input");
  const projectedCashbackEl = document.getElementById("checkout-projected-cashback");
  const toggleBonusBtn = document.getElementById("btn-toggle-bonuses");

  if (bonusBalanceEl) bonusBalanceEl.textContent = userAvailableBonuses;
  if (bonusMaxEl) bonusMaxEl.textContent = `${maxBonusesAllowed} ₴`;
  if (projectedCashbackEl) projectedCashbackEl.textContent = `+${projectedCashback} ₴`;

  if (bonusInputEl && !bonusInputEl.matches(":focus")) {
    bonusInputEl.value = bonusesUsed > 0 ? bonusesUsed : "";
  }

  if (bonusRow && bonusValEl) {
    if (bonusesUsed > 0) {
      bonusRow.classList.remove("hidden");
      bonusValEl.textContent = `-${bonusesUsed} ₴`;
    } else {
      bonusRow.classList.add("hidden");
    }
  }

  if (toggleBonusBtn) {
    if (userAvailableBonuses <= 0) {
      toggleBonusBtn.classList.add("hidden");
      const bonusBlock = document.getElementById("checkout-bonus-input-block");
      if (bonusBlock) bonusBlock.classList.add("hidden");
    } else {
      toggleBonusBtn.classList.remove("hidden");
      if (bonusesUsed > 0) {
        toggleBonusBtn.innerHTML = `<span>Списано ${bonusesUsed} ₴</span><span class="material-symbols-outlined text-xs">check</span>`;
        toggleBonusBtn.className = "px-3 py-1.5 rounded-xl bg-emerald-500/20 text-emerald-400 font-heading font-bold text-xs transition-all cursor-pointer border border-emerald-500/30 shadow-sm shrink-0 flex items-center gap-1";
      } else {
        toggleBonusBtn.innerHTML = `<span>Списати</span><span class="material-symbols-outlined text-xs">redeem</span>`;
        toggleBonusBtn.className = "px-3 py-1.5 rounded-xl bg-amber-500/20 hover:bg-amber-500 hover:text-black text-[#f59e0b] font-heading font-bold text-xs transition-all cursor-pointer border border-amber-500/30 shadow-sm shrink-0 flex items-center gap-1";
      }
    }
  }

  if (zoneNameEl) zoneNameEl.textContent = districtInfo.name;
  if (zoneTariffEl) zoneTariffEl.textContent = `від ${districtInfo.minFree} ₴ безкоштовно`;

  if (subtotalEl) subtotalEl.textContent = `${subtotal} ₴`;
  if (deliveryEl) {
    if (isPickup) {
      deliveryEl.textContent = "0 ₴ (Самовивіз)";
      deliveryEl.className = "font-bold text-emerald-400";
    } else {
      deliveryEl.textContent = isFreeDelivery ? "Безкоштовно" : `${deliveryFee} ₴`;
      deliveryEl.className = isFreeDelivery ? "font-bold text-emerald-400" : "font-bold text-white";
    }
  }

  if (freeThresholdEl) {
    if (isPickup) {
      freeThresholdEl.innerHTML = `<span class="text-emerald-400 font-semibold">🏪 Самовивіз з ресторану — безкоштовно (вул. Демо-Гриль, 00)</span>`;
    } else if (isFreeDelivery) {
      freeThresholdEl.innerHTML = `<span class="text-emerald-400 font-semibold">🎉 Безкоштовна доставка активна для вашої зони!</span>`;
    } else {
      const remaining = districtInfo.minFree - subtotal;
      freeThresholdEl.innerHTML = `<span>Додайте ще страв на <b>${remaining} ₴</b> для безкоштовної доставки</span>`;
    }
  }

  if (discountRow) {
    if (AppState.discountPercent > 0) {
      discountRow.classList.remove("hidden");
      discountValEl.textContent = `-${discountAmount} ₴ (${AppState.discountPercent}%)`;
    } else {
      discountRow.classList.add("hidden");
    }
  }

  if (totalEl) totalEl.textContent = `${finalTotal} ₴`;
  
  const orderBtn = document.getElementById("submit-order-btn");
  if (orderBtn) {
    orderBtn.textContent = isPickup 
      ? `Демо: самовивіз • ${finalTotal} ₴` 
      : `Демозамовлення • ${finalTotal} ₴`;
  }
}

function toggleBonusSpending() {
  const block = document.getElementById("checkout-bonus-input-block");
  if (!block) return;

  const userBonuses = (typeof CabinetState !== "undefined" && CabinetState.user && CabinetState.user.bonuses) || 0;
  if (userBonuses <= 0) {
    showToast("У вас поки немає бонусів. За це замовлення ви отримаєте 5% кешбеку!");
    return;
  }

  const isHidden = block.classList.contains("hidden");
  if (isHidden) {
    block.classList.remove("hidden");
    if (AppState.bonusesToUse === 0) {
      useMaxBonuses();
    }
  } else {
    if (AppState.bonusesToUse > 0) {
      AppState.bonusesToUse = 0;
      recalculateOrderTotals();
      showToast("Списання бонусів скасовано");
    }
    block.classList.add("hidden");
  }
}

function handleBonusInput(val) {
  let num = parseInt(val, 10);
  if (isNaN(num) || num < 0) num = 0;

  const subtotal = AppState.cart.reduce((acc, item) => acc + (item.price * item.quantity), 0);
  const discountAmount = Math.round(subtotal * (AppState.discountPercent / 100));
  const foodTotal = Math.max(0, subtotal - discountAmount);
  const userBonuses = (typeof CabinetState !== "undefined" && CabinetState.user && CabinetState.user.bonuses) || 0;
  const maxAllowed = Math.min(Math.floor(userBonuses), foodTotal);

  if (num > maxAllowed) {
    num = maxAllowed;
    const inp = document.getElementById("checkout-bonus-input");
    if (inp) inp.value = num;
  }

  AppState.bonusesToUse = num;
  recalculateOrderTotals();
}

function useMaxBonuses() {
  const subtotal = AppState.cart.reduce((acc, item) => acc + (item.price * item.quantity), 0);
  const discountAmount = Math.round(subtotal * (AppState.discountPercent / 100));
  const foodTotal = Math.max(0, subtotal - discountAmount);
  const userBonuses = (typeof CabinetState !== "undefined" && CabinetState.user && CabinetState.user.bonuses) || 0;
  const maxAllowed = Math.min(Math.floor(userBonuses), foodTotal);

  if (maxAllowed <= 0) {
    showToast("Немає доступних бонусів для списання");
    return;
  }

  AppState.bonusesToUse = maxAllowed;
  const inp = document.getElementById("checkout-bonus-input");
  if (inp) inp.value = maxAllowed;
  
  const block = document.getElementById("checkout-bonus-input-block");
  if (block) block.classList.remove("hidden");

  recalculateOrderTotals();
  showToast(`Застосовано списання ${maxAllowed} ₴ бонусів! 🎉`);
}

function toggleDeliveryTimeSelector(isExact) {
  const block = document.getElementById("exact-delivery-time-block");
  if (!block) return;
  if (isExact) {
    block.classList.remove("hidden");
  } else {
    block.classList.add("hidden");
  }
}

function applyPromoCode() {
  const input = document.getElementById("promo-input");
  const msg = document.getElementById("promo-msg");
  if (!input || !msg) return;

  const code = input.value.trim().toUpperCase();
  if (code === "AMBAR10") {
    AppState.promoCode = code;
    AppState.discountPercent = 10;
    msg.textContent = "Промокод успішно застосовано (-10%)!";
    msg.className = "text-xs text-emerald-400 mt-1 font-semibold block";
  } else if (code === "GRILL20") {
    AppState.promoCode = code;
    AppState.discountPercent = 20;
    msg.textContent = "Промокод успішно застосовано (-20%)!";
    msg.className = "text-xs text-emerald-400 mt-1 font-semibold block";
  } else {
    msg.textContent = "Невірний або прострочений промокод";
    msg.className = "text-xs text-rose-400 mt-1 block";
    AppState.discountPercent = 0;
  }

  recalculateOrderTotals();
}

// 9. ОФОРМЛЕННЯ ТА ПІДТВЕРДЖЕННЯ ЗАМОВЛЕННЯ
function submitFinalOrder(event) {
  if (event && event.preventDefault) event.preventDefault();
  if (AppState.cart.length === 0) {
    showToast("⚠️ Ваш кошик порожній");
    return;
  }

  const isPickup = AppState.orderType === "pickup";

  const {name: customerName, phone} = CabinetState.user;

  let addressStreet = "Вказано при підтвердженні";
  let fullDetailedAddress = "Самовивіз із ресторану (вул. Демо-Гриль, 00)";
  let districtName = "Самовивіз";
  let entrance = "";
  let floor = "";
  let apt = "";

  if (!isPickup) {

    ({address: addressStreet, entrance, floor, apt} = CabinetState.user);
    districtName = AppState.districts[AppState.selectedDistrict]?.name || "Запоріжжя";

    fullDetailedAddress = addressStreet;
    const extraParts = [];
    if (entrance) extraParts.push(`під'їзд ${entrance}`);
    if (floor) extraParts.push(`поверх ${floor}`);
    if (apt) extraParts.push(`кв./офіс ${apt}`);
    if (extraParts.length > 0 && addressStreet !== "Вказано при підтвердженні") {
      fullDetailedAddress += `, ${extraParts.join(", ")}`;
    }
  }

  const paymentMethod = document.querySelector('input[name="payment_method"]:checked')?.value || (isPickup ? "Оплата при отриманні в кафе" : "Готівкою кур'єру");
  
  const deliveryType = document.querySelector('input[name="delivery_time"]:checked')?.value || "asap";
  let deliveryTime = isPickup ? "Якнайшвидше (готовність ~20–30 хв)" : "Якнайшвидше (35-45 хв)";
  if (deliveryType === "exact") {
    const dateVal = document.getElementById("exact-delivery-date")?.value || "Сьогодні";
    const timeVal = document.getElementById("exact-delivery-time")?.value || "19:00";
    deliveryTime = isPickup ? `Самовивіз на час: ${dateVal}, о ${timeVal}` : `На точний час: ${dateVal}, о ${timeVal}`;
  }

  const orderNum = `AB-${Math.floor(100000 + Math.random() * 900000)}`;

  // Розрахунок сум з урахуванням знижки та бонусів
  const subtotal = AppState.cart.reduce((sum, item) => sum + item.price * item.quantity, 0);
  const district = AppState.districts[AppState.selectedDistrict] || AppState.districts.voznesenovsky;
  const isFreeDelivery = subtotal >= district.minFree;
  const deliveryFee = isPickup ? 0 : (isFreeDelivery ? 0 : district.fee);
  const discountAmount = Math.round((subtotal * AppState.discountPercent) / 100);
  const foodTotal = Math.max(0, subtotal - discountAmount);

  // Валідація та списання бонусів (закриття дір: строга перевірка наявного балансу)
  const currentAvailableBonuses = (typeof CabinetState !== "undefined" && CabinetState.user && typeof CabinetState.user.bonuses === "number")
    ? Math.max(0, Math.floor(CabinetState.user.bonuses))
    : 0;
  const bonusesUsed = Math.min(Math.max(0, Math.floor(AppState.bonusesToUse || 0)), Math.min(currentAvailableBonuses, foodTotal));
  
  const payableFood = Math.max(0, foodTotal - bonusesUsed);
  const finalTotal = Math.max(0, payableFood + deliveryFee);

  // 5% кешбек нараховується ТІЛЬКИ на реально сплачену грошима суму страв
  const earnedBonus = Math.round(payableFood * 0.05);

  // Автоматичний запис замовлення в Особистий кабінет
  if (typeof CabinetState !== "undefined") {
    const orderRecord = {
      id: orderNum,
      orderType: isPickup ? "pickup" : "delivery",
      customerName: customerName,
      name: customerName,
      date: new Date().toLocaleString("uk-UA", { day: "numeric", month: "long", year: "numeric", hour: "2-digit", minute: "2-digit" }),
      timestamp: Date.now(),
      items: AppState.cart.map(c => ({
        id: c.id,
        name: c.name,
        selectedSize: c.size ? { label: c.size } : null,
        price: c.price,
        quantity: c.quantity,
        image: c.image || "assets/original_logo_sq.png"
      })),
      subtotal: subtotal,
      deliveryFee: deliveryFee,
      discountAmount: discountAmount,
      bonusesUsed: bonusesUsed,
      bonusesEarned: earnedBonus,
      total: finalTotal,
      district: districtName,
      addressStreet: addressStreet,
      address: fullDetailedAddress,
      entrance: entrance,
      floor: floor,
      apt: apt,
      phone: phone,
      deliveryTime: deliveryTime,
      paymentMethod: paymentMethod,
      status: "Демо"
    };

    CabinetState.orders.unshift(orderRecord);
    // Списання бонусів та нарахування нового кешбеку
    CabinetState.user.bonuses = Math.max(0, currentAvailableBonuses - bonusesUsed) + earnedBonus;

    updateCabinetUI();
  }

  document.getElementById("success-order-id").textContent = orderNum;
  const successNameEl = document.getElementById("success-name");
  if (successNameEl) successNameEl.textContent = customerName;
  document.getElementById("success-address").textContent = isPickup 
    ? "🏪 Самовивіз: м. Запоріжжя, вул. Демо-Гриль, 00 (кафе «Амбар»)"
    : `${districtName}, ${fullDetailedAddress}`;
  document.getElementById("success-phone").textContent = phone;
  document.getElementById("success-time").textContent = deliveryTime;
  document.getElementById("success-payment").textContent = paymentMethod;

  // Відображення деталей бонусів в модалці успіху
  const successBonusRow = document.getElementById("success-bonuses-row");
  const successBonusText = document.getElementById("success-bonuses-text");
  if (successBonusRow && successBonusText) {
    if (bonusesUsed > 0 || earnedBonus > 0) {
      successBonusRow.classList.remove("hidden");
      successBonusRow.classList.add("flex");
      const parts = [];
      if (bonusesUsed > 0) parts.push(`Списано: -${bonusesUsed} ₴`);
      if (earnedBonus > 0) parts.push(`Нараховано кешбек: +${earnedBonus} ₴`);
      successBonusText.textContent = parts.join(" • ");
    } else {
      successBonusRow.classList.add("hidden");
      successBonusRow.classList.remove("flex");
    }
  }

  AppState.bonusesToUse = 0;
  AppState.cart = [];

  updateCartUI();
  closeCartDrawer();

  const modal = document.getElementById("order-success-modal");
  if (modal) modal.classList.remove("hidden");
}

function closeOrderSuccessModal() {
  const modal = document.getElementById("order-success-modal");
  if (modal) modal.classList.add("hidden");
}

// 10. БРОНЮВАННЯ СТОЛИКА В КАФЕ
function openTableBookingModal() {
  const modal = document.getElementById("table-booking-modal");
  const backdrop = document.getElementById("table-booking-backdrop");

  const dateInput = document.getElementById("booking-date");
  if (dateInput && !dateInput.value) {
    const today = new Date().toISOString().split("T")[0];
    dateInput.value = today;
    dateInput.min = today;
  }

  // Автоматичне підставлення даних із збереженого профілю клієнта
  if (typeof CabinetState !== "undefined" && CabinetState.user) {
    const nameInput = document.getElementById("booking-name");
    const nameBadge = document.getElementById("booking-name-from-profile");
    if (nameInput) {
      if (CabinetState.user.name && CabinetState.user.name.trim()) {
        nameInput.value = CabinetState.user.name.trim();
        if (nameBadge) nameBadge.classList.remove("hidden");
      } else {
        if (nameBadge) nameBadge.classList.add("hidden");
      }
    }

    const phoneInput = document.getElementById("booking-phone");
    const phoneBadge = document.getElementById("booking-phone-from-profile");
    if (phoneInput) {
      if (CabinetState.user.phone && CabinetState.user.phone.trim()) {
        phoneInput.value = CabinetState.user.phone.trim();
        if (phoneBadge) phoneBadge.classList.remove("hidden");
      } else {
        if (phoneBadge) phoneBadge.classList.add("hidden");
      }
    }
  }

  if (modal && backdrop) {
    backdrop.classList.remove("hidden");
    modal.classList.remove("hidden");
  }
}

function closeTableBookingModal() {
  const modal = document.getElementById("table-booking-modal");
  const backdrop = document.getElementById("table-booking-backdrop");
  if (modal && backdrop) {
    backdrop.classList.add("hidden");
    modal.classList.add("hidden");
  }
}

function setBookingDateQuick(daysOffset) {
  const dateInput = document.getElementById("booking-date");
  if (!dateInput) return;
  const d = new Date();
  d.setDate(d.getDate() + daysOffset);
  dateInput.value = d.toISOString().split("T")[0];
}

function setBookingTimeQuick(timeStr) {
  const timeSelect = document.getElementById("booking-time");
  if (timeSelect) timeSelect.value = timeStr;
}

function submitTableBooking(event) {
  event.preventDefault();

  const {name, phone} = CabinetState.user;
  const guests = document.getElementById("booking-guests")?.value || "2 персони";
  const rawDate = document.getElementById("booking-date")?.value || "";
  let displayDate = rawDate;
  if (rawDate) {
    const parts = rawDate.split("-");
    if (parts.length === 3) displayDate = `${parts[2]}.${parts[1]}.${parts[0]}`;
  }
  const time = document.getElementById("booking-time")?.value || "19:00";
  const hall = document.getElementById("booking-hall")?.value || "Основний лофт-зал";

  closeTableBookingModal();

  // Запис бронювання в Особистий кабінет клієнта
  if (typeof CabinetState !== "undefined") {
    const bookingRecord = {
      id: "BK-" + Math.floor(100000 + Math.random() * 900000),
      name: name,
      phone: phone,
      date: displayDate,
      time: time,
      guests: guests,
      hall: hall,
      createdAt: new Date().toLocaleDateString("uk-UA"),
      status: "Демо"
    };
    CabinetState.bookings.unshift(bookingRecord);

    updateCabinetUI();
  }

  // Безпечний рендеринг у модальне вікно (XSS-захищений)
  const confirmModal = document.getElementById("booking-confirm-modal");
  if (confirmModal) {
    const safeGuests = escapeHtml(guests);
    const safeName = escapeHtml(name);
    const safePhone = escapeHtml(phone);
    const safeDate = escapeHtml(displayDate);
    const safeTime = escapeHtml(time);
    const safeHall = escapeHtml(hall);

    document.getElementById("booking-conf-summary").innerHTML = `
      Приклад: стіл на <b>${safeGuests}</b>. Ім’я: <b>${safeName}</b> ${safePhone ? `(${safePhone})` : ""}.<br/>
      Дата та час: <b>${safeDate}, ${safeTime}</b> (${safeHall}).<br/>
      Адреса: <b>м. Запоріжжя, вул. Демо-Гриль, 00 (кафе «Амбар»)</b>. Бронювання до закладу не надсилалося.
    `;
    confirmModal.classList.remove("hidden");
  }
}

function closeBookingConfirmModal() {
  const modal = document.getElementById("booking-confirm-modal");
  if (modal) modal.classList.add("hidden");
}

// 11. ОБРАНЕ (FAVORITES)
function toggleFavorite(itemId) {
  const idx = AppState.favorites.indexOf(itemId);
  if (idx > -1) {
    AppState.favorites.splice(idx, 1);
    showToast("Видалено з обраного");
  } else {
    AppState.favorites.push(itemId);
    showToast("Додано до обраного ❤️");
  }

  updateFavoritesUI();
  renderMenuGrid();
}

function updateFavoritesUI() {
  const count = AppState.favorites.length;
  const badge = document.getElementById("fav-badge-count");
  const tabBadge = document.getElementById("fav-tab-badge");
  
  if (badge) {
    badge.textContent = count;
    if (count > 0) {
      badge.classList.remove("hidden");
    } else {
      badge.classList.add("hidden");
    }
  }

  if (tabBadge) {
    tabBadge.textContent = count;
    if (count > 0) {
      tabBadge.classList.remove("hidden");
    } else {
      tabBadge.classList.add("hidden");
    }
  }
}

function toggleFavoritesView() {
  if (AppState.currentCategory === "favorites") {
    setCategory("all");
  } else {
    setCategory("favorites");
  }
}

// 12. ТОСТИ (СПОВІЩЕННЯ)
let toastTimeout;
function showToast(message) {
  const toast = document.getElementById("app-toast");
  const msgEl = document.getElementById("toast-msg");
  if (!toast || !msgEl) return;

  msgEl.textContent = message;
  toast.classList.remove("opacity-0", "translate-y-4");
  
  clearTimeout(toastTimeout);
  toastTimeout = setTimeout(() => {
    toast.classList.add("opacity-0", "translate-y-4");
  }, 2500);
}

function getDeclension(number, titles) {
  const cases = [2, 0, 1, 1, 1, 2];
  return titles[(number % 100 > 4 && number % 100 < 20) ? 2 : cases[(number % 10 < 5) ? number % 10 : 5]];
}

// =========================================================================
// 13. ОСОБИСТИЙ КАБІНЕТ КЛІЄНТА ТА ЗАХИСТ ДАНИХ
// =========================================================================

const CabinetState = {
  user: { ...{"name": "Гість", "phone": "+380 (00) 000 00 11", "address": "вул. Демо-Гриль, 00", "entrance": "1", "floor": "3", "apt": "24"}, bonuses: 0 },
  orders: [],
  bookings: []
};

function resetDemoHistory() {
  CabinetState.orders = [];
  CabinetState.bookings = [];
  CabinetState.user.bonuses = 0;
  AppState.bonusesToUse = 0;
  updateCabinetUI();
  renderCabinetOrders();
  renderCabinetBookings();
  updateCartUI();
  showToast("Демоісторію очищено");
}

function updateCabinetUI() {
  // Оновлення ярлика кнопки кабінету в шапці
  const label = document.getElementById("header-cabinet-label");
  const dot = document.getElementById("cabinet-badge-dot");
  const cabBtn = document.getElementById("header-cabinet-btn");
  if (label) {
    label.textContent = "Демокабінет";
  }
  if (cabBtn) {
    cabBtn.title = "Демокабінет";
  }
  if (dot) {
    if (CabinetState.orders.length > 0 || CabinetState.user.bonuses > 0) {
      dot.classList.remove("hidden");
    } else {
      dot.classList.add("hidden");
    }
  }

  // Оновлення лічильників вкладок
  const ordersCountEl = document.getElementById("cab-tab-orders-count");
  if (ordersCountEl) ordersCountEl.textContent = CabinetState.orders.length;

  const bookingsCountEl = document.getElementById("cab-tab-bookings-count");
  if (bookingsCountEl) bookingsCountEl.textContent = CabinetState.bookings.length;

  // Оновлення бонусів
  const bonusEl = document.getElementById("cabinet-bonus-amount");
  if (bonusEl) bonusEl.textContent = CabinetState.user.bonuses;

  // Оновлення шапки модального вікна
  const titleEl = document.getElementById("cabinet-user-title");
  if (titleEl) {
    titleEl.textContent = CabinetState.user.name ? "Демокабінет" : "Особистий кабінет";
  }
  const phoneDisplay = document.getElementById("cabinet-user-phone-display");
  if (phoneDisplay) {
    phoneDisplay.textContent = CabinetState.user.phone || "Клієнт кафе «Амбар»";
  }

  // Заповнення полів форми налаштувань
  const nameInp = document.getElementById("cab-input-name");
  if (nameInp && !nameInp.matches(":focus")) nameInp.value = CabinetState.user.name || "";

  const phoneInp = document.getElementById("cab-input-phone");
  if (phoneInp && !phoneInp.matches(":focus")) phoneInp.value = CabinetState.user.phone || "";

  const addrInp = document.getElementById("cab-input-address");
  if (addrInp && !addrInp.matches(":focus")) addrInp.value = CabinetState.user.address || "";

  const entInp = document.getElementById("cab-input-entrance");
  if (entInp && !entInp.matches(":focus")) entInp.value = CabinetState.user.entrance || "";

  const floorInp = document.getElementById("cab-input-floor");
  if (floorInp && !floorInp.matches(":focus")) floorInp.value = CabinetState.user.floor || "";

  const aptInp = document.getElementById("cab-input-apt");
  if (aptInp && !aptInp.matches(":focus")) aptInp.value = CabinetState.user.apt || "";
}

function openCabinetModal() {
  const modal = document.getElementById("user-cabinet-modal");
  const backdrop = document.getElementById("user-cabinet-backdrop");
  if (modal && backdrop) {
    updateCabinetUI();
    renderCabinetOrders();
    renderCabinetBookings();
    backdrop.classList.remove("hidden");
    modal.classList.remove("hidden");

  }
}

function closeCabinetModal() {
  const modal = document.getElementById("user-cabinet-modal");
  const backdrop = document.getElementById("user-cabinet-backdrop");
  if (modal && backdrop) {
    modal.classList.add("hidden");
    backdrop.classList.add("hidden");
  }
}

function switchCabinetTab(tab) {
  const tabs = ["orders", "profile", "bookings"];
  tabs.forEach(t => {
    const btn = document.getElementById(`cab-tab-btn-${t}`);
    const content = document.getElementById(`cab-tab-content-${t}`);
    if (t === tab) {
      if (btn) {
        btn.className = "flex-1 py-2.5 rounded-xl bg-[#f59e0b] text-black font-bold transition-all flex items-center justify-center gap-1.5 shadow";
      }
      if (content) content.classList.remove("hidden");
    } else {
      if (btn) {
        btn.className = "flex-1 py-2.5 rounded-xl text-gray-400 hover:text-white transition-all flex items-center justify-center gap-1.5";
      }
      if (content) content.classList.add("hidden");
    }
  });

  if (tab === "orders") renderCabinetOrders();
  if (tab === "bookings") renderCabinetBookings();
}

function renderCabinetOrders() {
  const container = document.getElementById("cabinet-orders-list");
  if (!container) return;

  if (CabinetState.orders.length === 0) {
    container.innerHTML = `
      <div class="p-8 text-center bg-[#1e1e26] rounded-2xl border border-white/5 space-y-3">
        <span class="material-symbols-outlined text-4xl text-gray-500">receipt_long</span>
        <h4 class="font-heading font-bold text-sm text-white">У вас поки немає замовлень</h4>
        <p class="text-xs text-gray-400">Оберіть страви з мангалу, соковиті бургери чи суші та оформіть доставку!</p>
        <div class="flex items-center justify-center gap-2 pt-1 flex-wrap">
            <button data-click="closeCabinetModal" class="px-5 py-2.5 btn-amber text-xs font-bold font-heading rounded-full shadow cursor-pointer">
              Перейти до меню
            </button>
        </div>
      </div>
    `;
    return;
  }

  container.innerHTML = CabinetState.orders.map(order => {
    const isPickup = order.orderType === "pickup" || (order.address && order.address.includes("Самовивіз")) || (order.district && order.district.includes("Самовивіз"));

    const statusBadgeHtml = '<span class="px-2.5 py-1 rounded-full text-[11px] font-bold bg-amber-500/15 text-amber-300 border border-amber-500/25">Демо</span>';
    const statusNoticeHtml = '<p class="text-xs text-gray-400">Це лише приклад. Замовлення не надсилалося.</p>';
    return `
      <div class="p-4 rounded-2xl bg-[#17171a] border border-white/10 space-y-3 transition-all hover:border-white/20">
        <div class="flex items-center justify-between gap-2 flex-wrap">
          <div class="flex items-center gap-2">
            <div>
              <span class="font-heading font-extrabold text-sm text-amber-400">#${escapeHtml(order.id)}</span>
              <span class="text-[11px] text-stone-400 block">${escapeHtml(order.date)}</span>
            </div>
            ${isPickup ? `
              <span class="px-2 py-0.5 rounded-md text-[10px] font-bold bg-amber-500/15 text-amber-300 border border-amber-500/25 flex items-center gap-1">
                <span class="material-symbols-outlined text-xs">storefront</span>
                <span>САМОВИВІЗ</span>
              </span>
            ` : `
              <span class="px-2 py-0.5 rounded-md text-[10px] font-bold bg-stone-800 text-stone-300 border border-white/10 flex items-center gap-1">
                <span class="material-symbols-outlined text-xs">moped</span>
                <span>ДОСТАВКА</span>
              </span>
            `}
          </div>
          <div>
            ${statusBadgeHtml}
          </div>
        </div>

        ${statusNoticeHtml}

        <!-- Список страв -->
        <div class="divide-y divide-white/5 text-xs bg-[#121215] p-3 rounded-xl space-y-1 border border-white/5">
          ${order.items.map(it => `
            <div class="py-1 flex justify-between items-center text-stone-300">
              <div class="flex items-center gap-2">
                <span class="w-1.5 h-1.5 rounded-full bg-amber-500/80"></span>
                <span>${escapeHtml(it.name)} ${it.selectedSize ? `(${escapeHtml(it.selectedSize.label || it.selectedSize.size)})` : ""} × ${escapeHtml(it.quantity)}</span>
              </div>
              <span class="font-semibold text-white shrink-0">${it.price * it.quantity} ₴</span>
            </div>
          `).join("")}
        </div>

        <div class="pt-2 border-t border-white/5 flex items-center justify-between">
          <div class="min-w-0 pr-2">
            <span class="text-[11px] text-stone-400 block truncate">${isPickup ? "вул. Демо-Гриль, 00 (кафе «Амбар»)" : `📍 ${escapeHtml(order.address)}`}</span>
            <div class="flex items-center gap-2 flex-wrap mt-0.5">
              <span class="text-xs font-heading font-bold text-amber-400">Разом: ${escapeHtml(order.total)} ₴</span>
              ${order.bonusesUsed > 0 ? `<span class="text-[10px] text-amber-300 font-bold bg-amber-500/10 px-1.5 py-0.5 rounded border border-amber-500/20">Бонуси: -${escapeHtml(order.bonusesUsed)} ₴</span>` : ""}
              ${order.bonusesEarned > 0 ? `<span class="text-[10px] text-emerald-400 font-bold bg-emerald-500/10 px-1.5 py-0.5 rounded border border-emerald-500/20">🎁 +${escapeHtml(order.bonusesEarned)} ₴ кешбек</span>` : ""}
            </div>
          </div>
          <button data-click="repeatOrder" data-id="${escapeHtml(order.id)}" class="px-3.5 py-2 rounded-xl bg-white/5 hover:bg-amber-500 hover:text-stone-950 text-stone-200 text-xs font-heading font-bold transition-all flex items-center gap-1.5 border border-white/10 active:scale-95 shrink-0 cursor-pointer">
            <span class="material-symbols-outlined text-sm">replay</span>
            <span>Повторити</span>
          </button>
        </div>
      </div>
    `;
  }).join("");
}

function repeatOrder(orderId) {
  const order = CabinetState.orders.find(o => o.id === orderId);
  if (!order || !Array.isArray(order.items)) return;

  order.items.forEach(orderItem => {
    const original = MENU_ITEMS.find(m => m.id === orderItem.id);
    if (original) {
      AppState.cart.push({
        ...original,

        cartId: `c_${Date.now()}_${Math.random().toString(36).slice(2, 10)}`,
        size: orderItem.selectedSize?.label || null,
        selectedSize: orderItem.selectedSize || null,
        price: orderItem.price,
        quantity: orderItem.quantity
      });

    }
  });

  updateCartUI();
  closeCabinetModal();
  openCartDrawer();
  showToast(`Страви із замовлення #${order.id} додано до кошика!`);
}

function renderCabinetBookings() {
  const container = document.getElementById("cabinet-bookings-list");
  if (!container) return;

  if (CabinetState.bookings.length === 0) {
    container.innerHTML = `
      <div class="p-6 text-center bg-[#1e1e26] rounded-2xl border border-white/5 space-y-2">
        <span class="material-symbols-outlined text-3xl text-gray-500">table_restaurant</span>
        <h4 class="font-heading font-bold text-xs text-white">Активних броней немає</h4>
        <p class="text-[11px] text-gray-400">Забронюйте столик у нашому залі на вечір або свято.</p>
      </div>
    `;
    return;
  }

  container.innerHTML = CabinetState.bookings.map(b => {

    const statusClass = "bg-amber-500/10 text-amber-400 border-amber-500/20";
    return `
      <div class="p-4 rounded-2xl bg-[#1e1e26] border border-white/5 space-y-2">
        <div class="flex items-center justify-between">
          <span class="font-heading font-bold text-xs text-white">Бронь #${escapeHtml(b.id)}</span>
          <span class="px-2 py-0.5 rounded-full text-[10px] font-bold border ${statusClass}">
            ${escapeHtml(b.status)}
          </span>
        </div>
        <div class="text-xs text-gray-300 space-y-1">
          <p>📅 <b>${escapeHtml(b.date)} о ${escapeHtml(b.time)}</b></p>
          <p>👥 ${escapeHtml(b.guests)} • 🏛️ ${escapeHtml(b.hall)}</p>
          <p class="text-[11px] text-gray-400">Ім'я: ${escapeHtml(b.name)} ${b.phone ? `(${escapeHtml(b.phone)})` : ""}</p>
        </div>
      </div>
    `;
  }).join("");
}

// ІНІЦІАЛІЗАЦІЯ ПРИ ЗАВАНТАЖЕННІ
document.addEventListener("DOMContentLoaded", () => {
  // Гарантоване прокручування на самий верх сайту при оновленні сторінки
  if (typeof history !== "undefined" && "scrollRestoration" in history) {
    history.scrollRestoration = "manual";
  }
  window.scrollTo(0, 0);
  document.documentElement.scrollTop = 0;
  document.body.scrollTop = 0;


  clearLegacyDemoCache();
  updateCabinetUI();
  updateFavoritesUI();
  renderMenuGrid();
  updateCartUI();
});

// Додатковий захист від збереження позиції прокрутки браузером
window.addEventListener("beforeunload", () => {
  window.scrollTo(0, 0);
});

window.addEventListener("load", () => {
  setTimeout(() => {
    window.scrollTo(0, 0);
    document.documentElement.scrollTop = 0;
    document.body.scrollTop = 0;
  }, 20);
});
