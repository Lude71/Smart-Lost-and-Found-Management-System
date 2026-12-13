const $=(selector,root=document)=>root.querySelector(selector);
const $$=(selector,root=document)=>[...root.querySelectorAll(selector)];
const page=document.body.dataset.page||"home";
const pageLink=(path)=>location.pathname.includes("/pages/") ? (path === "index.html" ? "../index.html" : path.replace(/^pages\//, "")) : path;
const navItems=[
  ["Home","index.html","home"],["Browse items","pages/browse-items.html","browse"],
  ["Report lost","pages/report-lost.html","lost"],["Report found","pages/report-found.html","found"]
];
function headerMarkup(user){
  const links=navItems.map(([label,url,key])=>`<a class="${(page===key||(page==="details"&&key==="browse"))?"active":""}" href="${pageLink(url)}">${label}</a>`).join("");
  return `<header class="site-header"><div class="container nav-wrap">
    <a class="brand" href="${pageLink("index.html")}"><span class="brand-mark">⌕</span><span>smart<em>find</em></span></a>
    <nav class="main-nav" id="main-nav">${links}${user?.role==="admin"?`<a href="${pageLink('pages/admin-dashboard.html')}">Admin</a>`:''}</nav>
    <div class="nav-actions">${user?`<span class="user-pill"><span class="user-avatar">${escapeHTML(user.name.charAt(0).toUpperCase())}</span><span>${escapeHTML(user.name.split(" ")[0])}</span></span><button class="btn btn-secondary btn-sm" id="logout-btn">Log out</button>`:`<a class="btn btn-secondary btn-sm" href="${pageLink("pages/login.html")}">Log in</a><a class="btn btn-primary btn-sm" href="${pageLink("pages/register.html")}">Get started</a>`}</div>
    <button class="mobile-menu" id="mobile-menu" aria-label="Open navigation">☰</button>
  </div></header>`;
}
function footerMarkup(){return `<footer class="site-footer"><div class="container footer-inner"><a class="brand" href="${pageLink("index.html")}"><span class="brand-mark">⌕</span><span>smart<em>find</em></span></a><span>Making it easier to find what matters. © ${new Date().getFullYear()} SmartFind</span><div class="footer-links"><a href="${pageLink("pages/browse-items.html")}">Browse</a><a href="${pageLink("pages/report-found.html")}">Report found</a><a href="${pageLink("pages/login.html")}">Account</a></div></div></footer>`;}
function escapeHTML(value=""){return String(value).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));}
function showMessage(target,message,type="info"){if(!target)return;target.innerHTML=`<div class="notice notice-${type}" role="alert">${escapeHTML(message)}</div>`;}
function requireUser(user){if(!user){location.href="login.html";return false;}return true;}
function statusClass(status){if(status==="Found")return"found";if(status==="Pending Claim"||status==="Pending")return"pending";if(status==="Returned"||status==="Recovered")return"returned";return"";}
function itemCard(item){const icons={Electronics:"🎧",Documents:"🪪",Clothing:"🧥",Keys:"🔑","Personal items":"🎒",Books:"📚",Other:"📦"};return `<article class="item-card"><a href="item-details.html?id=${encodeURIComponent(item.id)}"><div class="item-visual ${item.type}"><span class="item-type">${item.type==="found"?"Found item":"Lost item"}</span>${icons[item.category]||"📦"}</div></a><div class="item-body"><h3>${escapeHTML(item.name)}</h3><p>${escapeHTML(item.description||"No description provided.")}</p><div class="item-meta"><span>⌖ ${escapeHTML(item.location)}</span><span>◷ ${escapeHTML(item.date)}</span></div><div class="item-bottom"><span class="status ${statusClass(item.status)}">${escapeHTML(item.status)}</span><a class="btn btn-secondary btn-sm" href="item-details.html?id=${encodeURIComponent(item.id)}">View details →</a></div></div></article>`;}
function emptyState(title,copy){return `<div class="empty-state"><div style="font-size:34px">⌕</div><strong>${escapeHTML(title)}</strong><span>${escapeHTML(copy)}</span></div>`;}
async function init(){
  const user=await API.currentUser().catch(()=>null);
  $("#site-header").innerHTML=headerMarkup(user);
  $("#site-footer").innerHTML=footerMarkup();
  $("#mobile-menu")?.addEventListener("click",()=>$("#main-nav").classList.toggle("open"));
  $("#logout-btn")?.addEventListener("click",async()=>{await API.logout();location.href="../index.html";});
  if(page==="home")await initHome();
  if(page==="register")initRegister();
  if(page==="login")initLogin();
  if(page==="lost"||page==="found")initReport(page,user);
  if(page==="browse")initBrowse();
  if(page==="dashboard")initDashboard(user);
  if(page==="details")initDetails();
  if(page==="claim")initClaim();
  if(page==="admin")initAdmin(user);
}
async function initHome(){const s=await API.stats().catch(()=>({total:0,found:0,returned:0}));$("#home-total-items").textContent=s.total;$("#home-found-items").textContent=s.found;$("#home-returned-items").textContent=s.returned;}
function initRegister(){
  $("#register-form")?.addEventListener("submit",async e=>{e.preventDefault();const f=e.currentTarget;const msg=$("#form-message");const data={name:f.name.value.trim(),email:f.email.value.trim(),password:f.password.value,phone:f.phone.value.trim()};
    if(data.password.length<8){showMessage(msg,"Use a password with at least 8 characters.","error");return;}
    if(data.password!==f.confirm_password.value){showMessage(msg,"The passwords do not match.","error");return;}
    try{await API.register(data);showMessage(msg,"Account created. You can now log in.","success");f.reset();setTimeout(()=>location.href="login.html",900);}catch(err){showMessage(msg,err.message,"error");}
  });
}
function initLogin(){
  $("#login-form")?.addEventListener("submit",async e=>{e.preventDefault();const f=e.currentTarget;try{const user=await API.login({email:f.email.value.trim(),password:f.password.value});location.href=user.role==="admin"?"admin-dashboard.html":"dashboard.html";}catch(err){showMessage($("#form-message"),err.message,"error");}});
}
function initReport(type,user){
  if(!requireUser(user))return;
  const form=$("#item-form");form?.addEventListener("submit",async e=>{e.preventDefault();const f=e.currentTarget;const data={type,name:f.name.value.trim(),category:f.category.value,description:f.description.value.trim(),location:f.location.value.trim()};
    try{await API.createItem(data);showMessage($("#form-message"),"Your report has been submitted successfully.","success");f.reset();}catch(err){showMessage($("#form-message"),err.message,"error");}
  });
}
async function initBrowse(){
  const results=$("#item-results"),search=$("#item-search"),type=$("#type-filter"),category=$("#category-filter");
  async function render(){try{const items=await API.getItems({query:search.value.trim(),type:type.value,category:category.value});results.innerHTML=items.length?items.map(itemCard).join(""):emptyState("No reports found","Try changing your search or filters.");}catch(err){results.innerHTML=emptyState("Unable to load reports",err.message);}}
  [search,type,category].forEach(el=>el?.addEventListener(el===search?"input":"change",render));await render();
}
async function initDashboard(user){
  if(!requireUser(user))return;
  $("#welcome-name").textContent=user.name.split(" ")[0];
  const [items,claims]=await Promise.all([API.getMyItems().catch(()=>[]),API.getMyClaims().catch(()=>[])]);
  $("#my-report-count").textContent=items.length;$("#my-claim-count").textContent=claims.length;
  $("#my-lost-count").textContent=items.filter(i=>i.type==="lost").length;
  $("#my-recent-items").innerHTML=items.length?`<div class="table-wrap"><table><thead><tr><th>Item</th><th>Type</th><th>Date</th><th>Status</th></tr></thead><tbody>${items.slice(-5).reverse().map(i=>`<tr><td><strong>${escapeHTML(i.name)}</strong></td><td>${escapeHTML(i.type)}</td><td>${escapeHTML(i.date)}</td><td><span class="status ${statusClass(i.status)}">${escapeHTML(i.status)}</span></td></tr>`).join("")}</tbody></table></div>`:emptyState("No reports yet","Your submitted reports will appear here.");
}
async function initDetails(){
  const id=new URLSearchParams(location.search).get("id");const content=$("#item-detail");
  if(!id){content.innerHTML=emptyState("No item selected","Return to Browse Items and choose a report.");return;}
  try{const item=await API.getItem(id);const user=await API.currentUser();
    content.innerHTML=`<div class="detail-layout"><section class="panel"><div class="detail-hero">${item.category==="Electronics"?"🎧":item.category==="Documents"?"🪪":item.category==="Keys"?"🔑":"📦"}</div><span class="status ${statusClass(item.status)}">${escapeHTML(item.status)}</span><h2>${escapeHTML(item.name)}</h2><p class="detail-description">${escapeHTML(item.description)}</p><div class="detail-list"><div><small>Category</small><b>${escapeHTML(item.category)}</b></div><div><small>Report type</small><b>${item.type==="found"?"Found item":"Lost item"}</b></div><div><small>Location</small><b>${escapeHTML(item.location)}</b></div><div><small>Date</small><b>${escapeHTML(item.date)}</b></div></div></section><aside class="panel"><h3>About this report</h3><p style="font-size:12px;margin:12px 0 20px">Reported by ${escapeHTML(item.reporter||"A campus user")}. For safety, distinctive identifying details should be shared privately in a claim rather than displayed publicly.</p>${item.type==="found"&&item.status!=="Returned"?`<a class="btn btn-primary btn-block" href="submit-claim.html?id=${encodeURIComponent(item.id)}">This is mine — submit a claim</a>`:`<p class="notice notice-info">Ownership claims are available for found-item reports.</p>`}<a class="btn btn-secondary btn-block" style="margin-top:10px" href="browse-items.html">Back to browse</a></aside></div>`;
  }catch(err){content.innerHTML=emptyState("Report unavailable",err.message);}
}
async function initClaim(){
  const id=new URLSearchParams(location.search).get("id"),user=await API.currentUser();if(!requireUser(user))return;
  try{const item=await API.getItem(id);if(item.type!=="found")throw new Error("Claims can only be submitted for found items.");$("#claim-item-name").textContent=item.name;$("#claim-form").addEventListener("submit",async e=>{e.preventDefault();try{await API.createClaim(id,e.currentTarget.explanation.value.trim());showMessage($("#form-message"),"Your claim has been submitted for administrator review.","success");e.currentTarget.reset();}catch(err){showMessage($("#form-message"),err.message,"error");}});}catch(err){showMessage($("#claim-message"),err.message,"error");$("#claim-form").hidden=true;}
}
async function initAdmin(user){
  if(!requireUser(user))return;if(user.role!=="admin"){location.href="dashboard.html";return;}
  async function render(){
    const [items,claims]=await Promise.all([API.adminItems(),API.adminClaims()]);
    $("#admin-items-count").textContent=items.length;$("#admin-pending-count").textContent=claims.filter(c=>c.status==="Pending").length;
    $("#admin-claims-table").innerHTML=claims.length?claims.map(c=>`<tr><td><strong>${escapeHTML(c.itemName)}</strong></td><td>${escapeHTML(c.claimant)}</td><td>${escapeHTML(c.email)}</td><td>${escapeHTML(c.explanation)}</td><td><span class="status ${statusClass(c.status)}">${escapeHTML(c.status)}</span></td><td><div class="table-actions">${c.status==="Pending"?`<button class="btn btn-primary btn-sm" data-claim="${c.id}" data-decision="Approved">Approve</button><button class="btn btn-danger btn-sm" data-claim="${c.id}" data-decision="Rejected">Reject</button>`:"—"}</div></td></tr>`).join(""):`<tr><td colspan="6">No ownership claims have been submitted.</td></tr>`;
    $("#admin-items-table").innerHTML=items.length?items.map(i=>`<tr><td><strong>${escapeHTML(i.name)}</strong></td><td>${escapeHTML(i.type)}</td><td>${escapeHTML(i.location)}</td><td><span class="status ${statusClass(i.status)}">${escapeHTML(i.status)}</span></td><td>Not available in current API</td></tr>`).join(""):`<tr><td colspan="5">No item reports have been submitted.</td></tr>`;
  }
  $("#admin-content").addEventListener("click",async e=>{const b=e.target.closest("[data-claim]");if(!b)return;try{await API.decideClaim(b.dataset.claim,b.dataset.decision);await render();}catch(err){showMessage($("#admin-message"),err.message,"error");}});
  await render();
}
document.addEventListener("DOMContentLoaded",init);
