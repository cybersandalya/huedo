import React,{useState} from "react";
import I from "./icons";
import "./workspace.css";

const pages=["Основная","Документооборот","Справочники","Разное"];
const servers=["MSK-DOMINO-03/ОУК","MSK-SED-02/ОУК","MSK-NSI-01/ОУК"];
const databases=[
 ["Входящие",0,"mail/ivanov.nsf"],
 ["Поручения",1,"sed/poruch/poruch.nsf"],
 ["Согласования",1,"sed/sogl/sogl_new2.nsf"],
 ["На контроле",1,"control/kontrol.nsf"],
 ["Сотрудники",2,"names.nsf"],
 ["Все документы",1,"sed/reestr/reestr.nsf"],
 ["Исходящие",0,"mail/out.nsf"],
 ["Черновики",0,"mail/drafts.nsf"],
 ["Избранное",0,"bookmark.nsf"],
 ["Просроченные",1,"control/otchet_final.nsf"],
 ["Исполненные",1,"archive/isp_OLD.nsf"],
 ["Виды документов",2,"nsi/spr/vid_doc.nsf"]
];
const initial=databases.map((_,i)=>i<6?0:-1);
function read(key){
 try{
 const saved=JSON.parse(localStorage.getItem(key));
 if(Array.isArray(saved)&&saved.length===initial.length&&saved.every(x=>Number.isInteger(x)&&x>=-1&&x<pages.length))return saved;
 }catch{}
 return initial;
}
function Catalog({layout,page,close,launch,save,folders}){
 const [server,change]=useState(0),[filter,search]=useState(""),[selected,select]=useState(null),[target,destination]=useState(page);
 const rows=databases.map(([title,s,path],id)=>({title,s,path,id})).filter(({title,s,path})=>(server===-1||s===server)&&(title+' '+path).toLowerCase().includes(filter.toLowerCase()));
 const current=rows.find(r=>r.id===selected)||rows[0];
 function add(id,open){
 const dest=layout[id]===-1?target:layout[id];
 save(id,dest);close();
 if(open)launch(id);
 }
 return <div className="shade"><div role="dialog" aria-label="Открыть базу данных" className="dialog db">
 <div className="bar"><I n="folder"/>Открыть базу данных<button onClick={close}>×</button></div>
 <div className="fields">
 <label>Сервер<select autoFocus value={server} onChange={e=>{change(+e.target.value);select(null)}}>
 {servers.map((s,i)=><option key={s} value={i}>{s}</option>)}<option value="-1">Все доступные серверы</option></select></label>
 <label>Поиск<input type="search" placeholder="Название или имя файла" value={filter} onChange={e=>search(e.target.value)}/></label>
 <div className="db-list">{rows.map(({title,id,path})=><button key={id} className={id===current?.id?"selected":""} onClick={()=>select(id)} onDoubleClick={()=>add(id,true)}><I n={folders[title]}/><b>{title}</b><span>{path}</span>{layout[id]>=0&&<I n="check"/>}</button>)}
 {!rows.length&&<p>На выбранном сервере база не обнаружена.</p>}</div>
 <p>Имя файла　{current?servers[current.s]+" ─ "+current.path:"—"}</p>
 <label>Страница<select value={target} onChange={e=>destination(+e.target.value)}>{pages.map((p,i)=><option value={i} key={p}>{p}</option>)}</select></label>
 <p>{current&&layout[current.id]>=0?"Ярлык уже размещён на странице «"+pages[layout[current.id]]+"».":"При открытии базы ярлык будет добавлен на выбранную страницу."}</p>
 <div className="row end"><button disabled={!current} onClick={()=>add(current.id,true)} className="primary">Открыть</button>
 <button disabled={!current} onClick={()=>{save(current.id,target);close()}}>{current&&layout[current.id]>=0?"Переместить":"Добавить ярлык"}</button><button onClick={close}>Отмена</button></div>
 </div></div></div>
}
export default function Workspace({me,desktop,catalog,setCatalog,setDesktop,go,dialog,sets,folders,status,people,kinds}){
 const key="sodp.workspace.1."+me;
 const [layout,update]=useState(()=>read(key)),[page,switchPage]=useState(0),[selected,select]=useState(null),[menu,pop]=useState(null);
 const count=layout.filter(x=>x>=0).length;
 function save(id,dest){
 const next=layout.map((p,i)=>id===i?dest:p);
 update(next);
 select(dest===-1?null:id);
 if(dest>=0){switchPage(dest);setDesktop(true)}
 status(dest<0?"Удалён только ярлык. База сохранена.":"Размещение ярлыка согласовано");
 try{localStorage.setItem(key,JSON.stringify(next))}catch{status("Размещение сохранено до закрытия окна")}
 }
 function launch(id){pop(null);go(databases[id][0])}
 const visible=selected!==null&&layout[selected]===page;
 return <>
 {desktop&&<div className="desk" onClick={()=>pop(null)} onKeyDown={e=>{if(e.key==="Escape")pop(null)}}>
 <div className="tools"><button onClick={()=>setCatalog(true)}><I n="folder"/>Открыть базу данных…</button><i/>
 <button onClick={()=>dialog("create")}><I n="new"/>Создать документ</button>
 <button onClick={()=>dialog("memo")}><I n="book"/>Шаблоны СЗ…</button>
 <button disabled={!visible} onClick={()=>save(selected,-1)}><b style={{color:"#b52c26",fontSize:16}}>×</b> Удалить ярлык</button>
 <span>Размещено ярлыков: {count} из {layout.length}</span></div>
 <div className="sheets">{pages.map((p,i)=><button key={p} className={i===page?"on":""} onClick={()=>{switchPage(i);select(null)}} onDragOver={e=>e.preventDefault()} onDrop={e=>{const value=e.dataTransfer.getData("application/x-sodp");if(value)save(Number(value),i)}}>{p}</button>)}</div>
 <div className="board" onContextMenu={e=>{e.preventDefault();pop({id:null,x:e.clientX,y:e.clientY})}} onClick={e=>{if(e.target===e.currentTarget)select(null)}}>
 <img className="watermark" src="/static/logo.svg?v=11" alt="" />
 {databases.map(([name,s,path],id)=>layout[id]===page&&<button key={id} draggable onDragStart={e=>e.dataTransfer.setData("application/x-sodp",String(id))} title={servers[s]+" — "+path+"\nДвойной щелчок для открытия"} className={"tile"+(selected===id?" focused":"")} onClick={()=>select(id)} onDoubleClick={()=>launch(id)} onKeyDown={e=>{if(e.key==="Enter")launch(id);if(e.key==="Delete")save(id,-1)}} onContextMenu={e=>{e.preventDefault();e.stopPropagation();select(id);pop({id,x:e.clientX,y:e.clientY})}}>
 <span className="badge">{name==="Сотрудники"?Object.keys(people).length:name==="Виды документов"?Object.keys(kinds).length:sets[name].length}</span>
 <I n={folders[name]} size={42}/><b>{name}</b><small>{servers[s]}</small></button>)}
 {!layout.includes(page)&&<button className="vacant" onClick={()=>setCatalog(true)}><I n="folder"/>Добавить ярлык…</button>}
 </div>
 <div className="desk-info"><I n="book"/>{visible?databases[selected][2]:"Двойной щелчок открывает базу данных. Для перемещения перетащите ярлык на вкладку страницы."}
 {visible&&<button onClick={()=>launch(selected)}>Открыть</button>}</div>
 {menu&&<div className="menu popup" style={{left:Math.min(menu.x,innerWidth-246),top:Math.min(menu.y,innerHeight-220)}}>
 {menu.id!==null&&<><button onClick={()=>launch(menu.id)}>Открыть</button>
 {pages.map((p,i)=>i!==page&&<button key={p} onClick={()=>save(menu.id,i)}>Переместить в «{p}»</button>)}
 <button onClick={()=>save(menu.id,-1)}>Удалить ярлык</button></>}
 <button onClick={()=>setCatalog(true)}>Открыть базу данных…</button></div>}
 </div>}
 {catalog&&<Catalog {...{page,layout,folders,save,launch}} close={()=>setCatalog(false)}/>}
 </>
}
