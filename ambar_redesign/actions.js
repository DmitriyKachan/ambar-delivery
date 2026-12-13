// Only these named UI actions are available. Attributes carry IDs, not JavaScript.
(() => {
  const actions = {
    click: {
      showMenu(event) { if (document.body.classList.contains('in-basket')) closeCartDrawer(); else scrollToMenu('all'); return false; },
      clearAndCloseHeaderSearch(event) { clearAndCloseHeaderSearch(); },
      openHeaderSearch(event) { openHeaderSearch(); },
      toggleFavoritesView(event) { toggleFavoritesView(); },
      openCabinetModal(event) { openCabinetModal(); },
      openTableBookingModal(event) { openTableBookingModal(); },
      openCartDrawer(event) { openCartDrawer(); },
      scrollToMenu_all(event) { scrollToMenu('all'); },
      scrollToMenu_favorites(event) { scrollToMenu('favorites'); },
      scrollToMenu_mangal(event) { scrollToMenu('mangal'); },
      scrollToMenu_pizza(event) { scrollToMenu('pizza'); },
      scrollToMenu_sushi(event) { scrollToMenu('sushi'); },
      scrollToMenu_setu(event) { scrollToMenu('setu'); },
      scrollToMenu_burgers(event) { scrollToMenu('burgers'); },
      scrollToMenu_wok(event) { scrollToMenu('wok'); },
      scrollToMenu_supov(event) { scrollToMenu('supov'); },
      scrollToMenu_salaty(event) { scrollToMenu('salaty'); },
      scrollToMenu_zakuski(event) { scrollToMenu('zakuski'); },
      scrollToMenu_deserty(event) { scrollToMenu('deserty'); },
      scrollToMenu_napitki(event) { scrollToMenu('napitki'); },
      loadMoreItems(event) { loadMoreItems(); },
      closeCartDrawer(event) { closeCartDrawer(); },
      clearBasket(event) { clearBasket(); },
      goToCheckout(event) { document.getElementById('drawer-checkout-section').scrollIntoView(); },
      setOrderType_delivery(event) { setOrderType('delivery'); },
      setOrderType_pickup(event) { setOrderType('pickup'); },
      applyPromoCode(event) { applyPromoCode(); },
      toggleBonusSpending(event) { toggleBonusSpending(); },
      useMaxBonuses(event) { useMaxBonuses(); },
      submitFinalOrder(event) { submitFinalOrder(event); },
      closeDishConfigurator(event) { closeDishConfigurator(); },
      keepModalOpen(event) { event.stopPropagation(); },
      changeModalQty_minus1(event) { changeModalQty(-1); },
      changeModalQty_1(event) { changeModalQty(1); },
      addConfiguredItemToCart(event) { addConfiguredItemToCart(); },
      closeTableBookingModal(event) { closeTableBookingModal(); },
      setBookingDateQuick_0(event) { setBookingDateQuick(0); },
      setBookingDateQuick_1(event) { setBookingDateQuick(1); },
      setBookingDateQuick_2(event) { setBookingDateQuick(2); },
      setBookingTimeQuick_1800(event) { setBookingTimeQuick('18:00'); },
      setBookingTimeQuick_1900(event) { setBookingTimeQuick('19:00'); },
      setBookingTimeQuick_2000(event) { setBookingTimeQuick('20:00'); },
      closeBookingConfirmModal(event) { closeBookingConfirmModal(); },
      closeOrderSuccessModal(event) { closeOrderSuccessModal(); },
      closeCabinetModal(event) { closeCabinetModal(); },
      switchCabinetTab_orders(event) { switchCabinetTab('orders'); },
      switchCabinetTab_profile(event) { switchCabinetTab('profile'); },
      switchCabinetTab_bookings(event) { switchCabinetTab('bookings'); },
      bookFromCabinet(event) { closeCabinetModal(); openTableBookingModal(); },
      resetDemoHistory(event) { resetDemoHistory(); },
      browseCategory_mangal(event) { browseCategory('mangal'); return false; },
      browseCategory_pizza(event) { browseCategory('pizza'); return false; },
      browseCategory_sushi(event) { browseCategory('sushi'); return false; },
      browseCategory_setu(event) { browseCategory('setu'); return false; },
      browseCategory_burgers(event) { browseCategory('burgers'); return false; },
      browseCategory_wok(event) { browseCategory('wok'); return false; },
      setCategory(event) { setCategory('all'); },
      resetFilters(event) { resetFilters(); },
      openDishConfigurator(event) { openDishConfigurator(this.dataset.id); },
      toggleFavorite(event) { event.stopPropagation(); toggleFavorite(this.dataset.id); },
      selectModalSize(event) { selectModalSize(this.dataset.id); },
      removeCartItem(event) { removeCartItem(this.dataset.id); },
      changeCartItemQty_minus1(event) { changeCartItemQty(this.dataset.id, -1); },
      changeCartItemQty_1(event) { changeCartItemQty(this.dataset.id, 1); },
      quickAddToCart(event) { quickAddToCart(this.dataset.id); },
      repeatOrder(event) { repeatOrder(this.dataset.id); },
    },
    input: {
      handleSearch(event) { handleSearch(this.value); },
      handleBonusInput(event) { handleBonusInput(this.value); },
    },
    change: {
      toggleDeliveryTimeSelector_false(event) { toggleDeliveryTimeSelector(false); },
      toggleDeliveryTimeSelector_true(event) { toggleDeliveryTimeSelector(true); },
    },
    submit: {
      submitTableBooking(event) { submitTableBooking(event); },
    },
    error: {
      imageFallback(event) { this.removeAttribute('data-error'); this.src = 'assets/original_logo_sq.png'; },
    },

  };
  for (const [type, group] of Object.entries(actions)) {
    document.addEventListener(type, event => {
      const element = event.target.closest?.('[data-' + type + ']');
      if (!element) return;
      const key = element.getAttribute('data-' + type);
      if (!Object.prototype.hasOwnProperty.call(group, key)) return;
      if (group[key].call(element, event) === false) event.preventDefault();
    }, type === 'error');
  }
})();
