const articles = [
  {
    title: "قانون الزام به ثبت رسمی معاملات املاک؛ آثار و شرایط اجرا",
    category: "اسناد و ثبت املاک",
    summary: "بررسی دامنه قانون الزام به ثبت رسمی معاملات اموال غیرمنقول، شرط زمانی اجرای ماده ۱، آثار ثبت‌نکردن معامله و نقش دفاتر اسناد رسمی.",
    url: "articles/official-registration-real-estate.html",
    keywords: ["قانون الزام به ثبت رسمی معاملات اموال غیرمنقول","ثبت رسمی ملک","قولنامه","مبایعه نامه","سند عادی","دفترخانه","سامانه ثبت الکترونیک اسناد"],
    content: "معاملات املاک ثبت اسناد مالکیت دعاوی ملکی"
  }
];
const grid = document.getElementById("article-grid");
const empty = document.getElementById("empty-state");
const count = document.getElementById("result-count");
const meta = document.getElementById("results-meta");
const searchForm = document.getElementById("search-form");
const searchInput = document.getElementById("search-input");
const categoryList = document.getElementById("category-list");
let activeCategory = "همه";
const normalize = value => String(value || "").replace(/[يى]/g,"ی").replace(/ك/g,"ک").replace(/\u200c/g," ").toLocaleLowerCase("fa").trim();
function render(){
  const query = normalize(searchInput.value);
  const filtered = articles.filter(article => {
    const categoryMatch = activeCategory === "همه" || article.category === activeCategory;
    const searchable = normalize([article.title,article.summary,article.content,article.category,...(article.keywords||[])].join(" "));
    return categoryMatch && (!query || searchable.includes(query));
  });
  grid.innerHTML = "";
  filtered.forEach(article => {
    const card = document.createElement("article");
    card.className = "article-card";
    const tag = document.createElement("span"); tag.className = "tag"; tag.textContent = article.category;
    const title = document.createElement("h3"); title.textContent = article.title;
    const summary = document.createElement("p"); summary.textContent = article.summary;
    const link = document.createElement("a"); link.href = article.url; link.textContent = "مطالعه مقاله";
    card.append(tag,title,summary,link); grid.append(card);
  });
  count.textContent = new Intl.NumberFormat("fa-IR").format(filtered.length) + " مقاله";
  meta.textContent = query ? "نتایج جست‌وجو برای: " + searchInput.value : "فهرست مقالات";
  empty.hidden = filtered.length !== 0;
  if(filtered.length === 0 && articles.length > 0){
    empty.querySelector("h3").textContent = "مقاله‌ای با این مشخصات پیدا نشد";
    empty.querySelector("p").textContent = "عبارت جست‌وجو یا دسته‌بندی انتخاب‌شده را تغییر دهید.";
  }
}
searchForm.addEventListener("submit",event=>{event.preventDefault();render()});
searchInput.addEventListener("input",render);
categoryList.addEventListener("click",event=>{
  const button = event.target.closest("button[data-category]");
  if(!button)return;
  activeCategory = button.dataset.category;
  categoryList.querySelectorAll("button").forEach(item=>item.classList.toggle("active",item===button));
  render();
});
document.getElementById("year").textContent = new Date().toLocaleDateString("fa-IR-u-nu-latn",{year:"numeric"});
render();
