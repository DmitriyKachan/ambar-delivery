const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
const specials = [
  ['Мангал на вугіллі','Вогонь.<br><em>М’ясо.</em> Смак.','−20% на замовлення з кодом <strong>GRILL20</strong>','Обрати гриль','mangal'],
  ['Неаполітанська піца','Тонка.<br><em>Хрустка.</em>','Оберіть улюблену начинку та розмір піци.','Обрати піцу','pizza'],
  ['Бургери та крильця','Соковиті<br><em>бургери.</em>','Яловичина, пікантні соуси та м’яка булочка.','До бургерів','burgers']
];
let specialIndex=0;
const switches=document.querySelectorAll('.special-switch button');
const specialPhotos=document.querySelectorAll('.fire-photos img');
const specialLink=document.getElementById('special-link');
switches.forEach((button,index)=>button.addEventListener('click',()=>{
  if(specialIndex===index) return;
  specialIndex=index;
  const [label,title,detail,action]=specials[index];
  switches.forEach((b,n)=>{
    b.setAttribute('aria-pressed',String(index===n));
    specialPhotos[n].classList.toggle('current',index===n);
  });
  document.getElementById('special-label').textContent=label;
  document.querySelector('.fire h1').innerHTML=title;
  document.getElementById('special-detail').innerHTML=detail;
  specialLink.firstElementChild.textContent=action;
  if(!reducedMotion.matches) document.querySelector('.fire-copy').animate(
    [{opacity:.35,transform:'translateY(8px)'},{opacity:1,transform:'none'}],{duration:340,easing:'ease-out'});
}));
specialLink.onclick=()=>{
  handleSearch('');
  scrollToMenu(specials[specialIndex][4]);
};
let menuPosition=0,menuTrigger;
function displayBasket(open){
  if(document.body.classList.contains('in-basket')===open) return;
  if(open){
    clearTimeout(toastTimeout);
    document.getElementById("app-toast").classList.add("opacity-0");
    menuPosition=window.scrollY;
    menuTrigger=document.activeElement;
  }
  document.body.classList.toggle('in-basket',open);
  document.getElementById('cart-drawer').classList.toggle('hidden',!open);
  window.scrollTo({top:open?0:menuPosition,behavior:'instant'});
  if(open) document.getElementById('basket-title').focus({preventScroll:true});
  else if(menuTrigger?.isConnected) menuTrigger.focus({preventScroll:true});
}
function closeCartDrawer(){
  if(history.state?.ambarBasket && location.hash==='#basket') history.back();
  else {
    if(location.hash==='#basket') history.replaceState(null,'',location.pathname+location.search);
    displayBasket(false);
  }
}
function syncBasketRoute(){
  if(location.hash==='#basket') openCartDrawer();
  else displayBasket(false);
}
window.addEventListener('popstate',syncBasketRoute);
window.addEventListener('hashchange',syncBasketRoute);
document.addEventListener('DOMContentLoaded',syncBasketRoute);
function clearBasket(){
  if(!confirm('Видалити всі страви з кошика?')) return;
  AppState.cart=[];
  saveState();
  updateCartUI();
}
// Reveal once on entry. Content stays visible if animations are unavailable.
function observeEntrances(motion, describe){
  const active=new Set();
  motion.addEventListener('change',()=>{
    if(motion.matches) for(const animation of active) animation.cancel();
  });
  const observer=new IntersectionObserver(entries=>{
    let step=0;
    for(const entry of entries){
      if(!entry.isIntersecting) continue;
      const el=entry.target;
      observer.unobserve(el);
      if(motion.matches || entry.boundingClientRect.bottom<=0) continue;
      const [distance,delay,duration]=describe(el,step++);
      const animation=el.animate([
        {opacity:0,translate:'0 '+distance+'px'},
        {opacity:1,translate:'0 0'}
      ],{id:'appear',duration,delay,fill:'backwards',easing:'cubic-bezier(.22,1,.36,1)'});
      active.add(animation);
      animation.oncancel=animation.onfinish=()=>active.delete(animation);
    }
  },{rootMargin:'0px 0px 22px 0px'});
  return observer;
}

const cardObserver=observeEntrances(reducedMotion,(card,index)=>{
  seenDishes.add(card.querySelector('.btn-amber')?.getAttribute('onclick'));
  return [15,Math.min(index,3)*60,360];
});
const sectionObserver=observeEntrances(reducedMotion,(el,index)=>{
  if(el.matches('h2,h3')) return [16,0,400];
  if(el.matches('.service-row>*')) return [12,Math.min(index+1,3)*50,400];
  return [15,Math.min(index,2)*65,370];
});
document.querySelectorAll('.service-row>*,#menu-categories-nav+section h2,#catalog>section:last-child h3,#catalog>section:last-child .grid>div,footer>div:first-child>div,#drawer-cart-recommendations').forEach(el=>sectionObserver.observe(el));
const seenDishes=new Set();
let lastCount;
// Animate only the counts that actually changed. Keep the quantity buttons mounted.
function popCount(node){
  if(reducedMotion.matches || !node) return;
  node.getAnimations().filter(a=>a.id==='quantity-pop').forEach(a=>a.cancel());
  node.animate([{transform:'scale(.7)'},{transform:'scale(1.3)'},{transform:'scale(1)'}],
    {id:'quantity-pop',duration:350,easing:'cubic-bezier(.34,1.56,.64,1)'});
}
function updateBasketLabels(count,total){
  const number=document.getElementById('basket-count');
  number.textContent=count;
  document.getElementById('basket-subtotal').textContent=total+' ₴';
  if(lastCount!==undefined && count!==lastCount && count){
    document.querySelectorAll('.cart-badge-count,#basket-count,#floating-cart-count').forEach(popCount);
  }
  lastCount=count;
  syncMenuQuantities();
}
function quantityControl(key){
  const row=document.createElement('div');
  row.className='dish-quantity';
  row.dataset.variant=key;
  row.innerHTML='<button type="button" aria-label="Зменшити кількість">−</button><span aria-live="polite"></span><button type="button" aria-label="Збільшити кількість">+</button>';
  return row;
}
function syncMenuQuantities(){
  const editing=typeof editingOrderId!=='undefined' && editingOrderId;
  const groups=new Map();
  if(!editing) for(const line of AppState.cart){
    const id=String(line.id);
    if(!groups.has(id)) groups.set(id,new Map());
    const variants=groups.get(id), size=line.size||'';
    if(!variants.has(size)) variants.set(size,[]);
    variants.get(size).push(line);
  }
  for(const card of document.querySelectorAll('#food-grid-container .food-card')){
    const add=card.querySelector('.btn-amber');
    if(!add) continue;
    const id=add.getAttribute('onclick')?.match(/\('([^']+)'\)/)?.[1];
    if(!id) continue;
    const variants=groups.get(id);
    const pizza=add.getAttribute('onclick').startsWith('openDishConfigurator');
    if(!pizza && !add.dataset.plus){
      add.dataset.plus='true';
      add.firstElementChild.textContent='add';
    }
    const bar=add.parentElement;
    const focused=bar.contains(document.activeElement);
    for(const row of bar.querySelectorAll('.dish-quantity')){
      if(!variants?.has(row.dataset.variant)) row.remove();
    }
    add.hidden=!!variants&&!pizza;
    bar.classList.toggle('with-sizes',!!variants&&pizza);
    if(!variants){
      if(focused && !bar.contains(document.activeElement)) add.focus({preventScroll:true});
      continue;
    }
    for(const [size,lines] of variants){
      let row=Array.from(bar.querySelectorAll('.dish-quantity')).find(r=>r.dataset.variant===size);
      const created=!row;
      if(created){
        row=quantityControl(size);
        bar.append(row);
        if(size) row.setAttribute('aria-label',size);
      }
      const value=row.querySelector('span');
      const count=String(lines.reduce((sum,line)=>sum+line.quantity,0));
      if(value.textContent!==count){
        value.textContent=count;
        if(!created||focused||lastAddedCard===card) popCount(value);
      }
      row.firstElementChild.onclick=()=>changeCartItemQty(lines[lines.length-1].cartId,-1);
      row.lastElementChild.onclick=()=>changeCartItemQty(lines[lines.length-1].cartId,1);
      if(created && focused && !pizza) row.lastElementChild.focus({preventScroll:true});
    }
  }
}
let lastAddedCard=null;
document.addEventListener('click',event=>{
  const btn=event.target.closest('.food-card .btn-amber');
  if(btn) lastAddedCard=btn.closest('.food-card');
},true);

function scrollToMenu(categoryKey) {
  if (categoryKey) {
    setCategory(categoryKey);
  }
  
  // Плавна прокрутка до каталогу страв з урахуванням висоти закріпленого хедера
  const target = document.getElementById("menu-categories-nav") || document.getElementById("food-grid-container");
  if (target) {
    const headerOffset = 78;
    const elementPosition = target.previousElementSibling.getBoundingClientRect().bottom + parseFloat(getComputedStyle(target).marginTop);
    const offsetPosition = elementPosition + window.pageYOffset - headerOffset;

    window.scrollTo({
      top: Math.max(0, offsetPosition),
      behavior: reducedMotion.matches ? "instant" : "smooth"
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
        const rail = btn.parentElement;
        rail.scrollTo({left:btn.offsetLeft-(rail.clientWidth-btn.offsetWidth)/2,behavior:reducedMotion.matches?'instant':'smooth'});
      } catch(e) {}
    } else {
      btn.classList.remove("active");
    }
  });

  renderMenuGrid();
}


// Keep checkout navigation separate from the existing order and account logic.
function openCartDrawer(){
  if(location.hash!=='#basket') history.pushState({ambarBasket:true},'','#basket');
  displayBasket(true);
  const profile = CabinetState.user;
  if(!profile) return;
  for(const field of ['name','phone','address','entrance','floor','apt']){
    const input=document.getElementById('order-'+field);
    if(!input || !profile[field]) continue;
    if(!input.value.trim()){
      input.value=profile[field];
      if(field==='address') handleAddressInput(input.value);
    }
    const badge=document.getElementById('order-'+field+'-from-profile');
    if(badge) badge.classList.toggle('hidden',input.value.trim()!==String(profile[field]));
  }
}
const renderOriginalCart=updateCartUI;
updateCartUI=function(){
  renderOriginalCart();
  const items=AppState.cart;
  updateBasketLabels(items.reduce((sum,i)=>sum+i.quantity,0),items.reduce((sum,i)=>sum+i.quantity*i.price,0));
  for(const btn of document.querySelectorAll('#drawer-cart-items button[onclick^="changeCartItemQty"]')){
    btn.setAttribute('aria-label',btn.textContent.trim()==='+'?'Збільшити кількість':'Зменшити кількість');
  }
};
const renderOriginalMenu=renderMenuGrid;
renderMenuGrid=function(){
  const grid=document.getElementById('food-grid-container');
  cardObserver.disconnect();
  renderOriginalMenu();
  syncMenuQuantities();
  for(const card of grid.querySelectorAll('.food-card')){
    const key=card.querySelector('.btn-amber')?.getAttribute('onclick');
    if(!seenDishes.has(key)) cardObserver.observe(card);
  }
};
document.addEventListener('keydown',event=>{
  if(event.key!=='Escape'||!document.body.classList.contains('in-basket')) return;
  if(document.querySelector('#modal-backdrop:not(.hidden), #address-suggestions:not(.hidden), #user-cabinet-modal:not(.hidden), #client-auth-modal:not(.hidden)')) return;
  event.stopImmediatePropagation();
  closeCartDrawer();
},true);

function browseCategory(key){
  const browse=()=>{handleSearch('');scrollToMenu(key)};
  if(!document.body.classList.contains('in-basket')) return browse();
  if(history.state?.ambarBasket) window.addEventListener('popstate',browse,{once:true});
  else requestAnimationFrame(browse);
  closeCartDrawer();
}

// Sample a unit-mass damped spring at 10 ms intervals for compositor transitions.
function buttonSpring(stiffness,damping){
  const a=damping/2, w=Math.sqrt(stiffness-a*a), values=[];
  for(let frame=0;frame<50;frame++){
    const t=frame/100;
    values.push((1-Math.exp(-a*t)*(Math.cos(w*t)+a/w*Math.sin(w*t))).toFixed(4));
  }
  return 'linear('+values.join(',')+',1)';
}
if(CSS.supports('transition-timing-function','linear(0,1)')){
  for(const [name,k,d] of [['tap',400,20],['add',400,22],['step',500,25]]){
    document.documentElement.style.setProperty('--spring-'+name,buttonSpring(k,d));
  }
}
const originalNotification=showToast;
showToast=function(message){
  document.getElementById('app-toast').classList.toggle('added-dish',message.includes('додано до кошика'));
  originalNotification(message);
};

// Keep very short taps visible without delaying the action.
const tapTimers=new WeakMap();
document.addEventListener('pointerdown',event=>{
  const button=event.target.closest('button:not(:disabled)');
  if(!button || event.button!==0 || reducedMotion.matches) return;
  clearTimeout(tapTimers.get(button));
  button.classList.add('tap-down');
  tapTimers.set(button,setTimeout(()=>button.classList.remove('tap-down'),95));
},{passive:true});
