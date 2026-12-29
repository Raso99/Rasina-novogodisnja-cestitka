const person=document.body.dataset.person||"Наша";document.querySelectorAll("[data-person-name]").forEach(el=>el.textContent=person);
const key="jelka-"+(document.body.dataset.slug||"demo");const ornaments=[...document.querySelectorAll(".ornament")];let photos=JSON.parse(localStorage.getItem(key)||"[]");
function render(){ornaments.forEach((o,i)=>{o.innerHTML="";if(photos[i]){const img=document.createElement("img");img.src=photos[i];o.append(img);o.title="Отвори фотографију"}else{o.title="Овде ће бити фотографија"}})}
function showPhoto(i){if(!photos[i])return;const modal=document.querySelector(".modal");modal.querySelector("img").src=photos[i];modal.classList.add("open")}
ornaments.forEach((o,i)=>o.addEventListener("click",()=>showPhoto(i)));
document.querySelector(".modal button")?.addEventListener("click",()=>document.querySelector(".modal").classList.remove("open"));
document.querySelector(".modal")?.addEventListener("click",e=>{if(e.target.classList.contains("modal"))e.currentTarget.classList.remove("open")});
document.querySelector("#adminOpen")?.addEventListener("click",()=>{const panel=document.querySelector(".admin-panel");panel.classList.toggle("open")});
document.querySelector("#photoInput")?.addEventListener("change",async e=>{const files=[...e.target.files];for(const file of files){if(!file.type.startsWith("image/"))continue;const data=await new Promise(resolve=>{const reader=new FileReader();reader.onload=()=>resolve(reader.result);reader.readAsDataURL(file)});const empty=photos.findIndex(x=>!x);if(empty>=0)photos[empty]=data;else if(photos.length<ornaments.length)photos.push(data)}localStorage.setItem(key,JSON.stringify(photos));render();e.target.value=""});
document.querySelector("#clearPhotos")?.addEventListener("click",()=>{if(confirm("Обрисати фотографије сачуване у овом прегледачу?")){photos=[];localStorage.removeItem(key);render()}});
render();