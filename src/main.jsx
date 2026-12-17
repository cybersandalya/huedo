import React, { useState as state, useEffect } from "react";
import { createRoot } from "react-dom/client";
import I, { Defs } from "./icons";
import "./app.css";
import Workspace from "./Workspace";
import MemoTemplates from "./MemoTemplates";

const date = (v) => new Date(v).toLocaleDateString("ru-RU");
const iso = (d = new Date()) =>
  [
    d.getFullYear(),
    ...[d.getMonth() + 1, d.getDate()].map((x) => String(x).padStart(2, "0")),
  ].join("-");
const time = (v) => new Date(v).toLocaleTimeString("ru-RU").slice(0, 5);
const num = (d) =>
  d.kind + "-" + (1462 + d.id) + "/" + (d.issued || d.history[0].time).slice(2, 4);
const actions = {
  approve: "Согласовать",
  delegate: "Делегировать",
  return: "Вернуть на доработку",
  finish: "Исполнить",
  edit: "Редактировать",
  create: "Создать документ",
};
const sections = [
  [
    "Моя работа",
    ["inbox", "Входящие"],
    ["send", "Исходящие"],
    ["edit", "Черновики"],
    ["star", "Избранное"],
    ["clock", "Просроченные"],
  ],
  [
    "Документооборот",
    ["paper", "Все документы"],
    ["folder", "Поручения"],
    ["ok", "Согласования"],
    ["flag", "На контроле"],
    ["check", "Исполненные"],
  ],
  ["Справочники", ["book", "Сотрудники"], ["route", "Виды документов"]],
];
const folders = Object.fromEntries(
  sections.flatMap((s) => s.slice(1).map(([k, v]) => [v, k])),
);
function Calendar({ day, onDay }) {
  const [month, setMonth] = state(new Date());
  const y = month.getFullYear(),
    m = month.getMonth(),
    offset = (new Date(y, m, 1).getDay() + 6) % 7;
  const change = (n) => setMonth(new Date(y, m + n, 1));
  return (
    <div className="calendar">
      <div className="month">
        <button onClick={() => change(-1)}>◀</button>
        {month.toLocaleString("ru", { month: "long" })} {y}
        <button onClick={() => change(1)}>▶</button>
      </div>
      <div className="days">
        {"Пн Вт Ср Чт Пт Сб Вс".split(" ").map((x) => (
          <b key={x}>{x}</b>
        ))}
        {Array.from(
          {
            length:
              Math.ceil((offset + new Date(y, m + 1, 0).getDate()) / 7) * 7,
          },
          (_, i) => {
            const d = new Date(y, m, i - offset + 1),
              v = iso(d);
            return (
              <button
                key={i}
                title={"Срок исполнения " + date(v)}
                onClick={() => onDay(v)}
                className={
                  day === v
                    ? "active"
                    : v === iso()
                      ? "today"
                      : d.getMonth() !== m
                        ? "muted"
                        : ""
                }
              >
                {d.getDate()}
              </button>
            );
          },
        )}
      </div>
    </div>
  );
}
function App() {
  const [templates, setTemplates] = state(false);
  const [desktop, setDesktop] = state(true);
  const [catalog, setCatalog] = state(false);
  const [{ docs, people, kinds, demo, counts = {}, total = 0, pages = 1, page: current = 1 }, setData] = state({
    docs: [],
    people: {},
    kinds: {},
  });
  const [me, identify] = state(""),
    [folder, choose] = state("Входящие"),
    [sel, select] = state(null);
  const [q, query] = state(""),
    [day, setDay] = state(""),
    [sort, order] = state(["updated", -1]),
    [pane, view] = state(0);
  const [modal, show] = state(""),
    [form, fill] = state({}),
    [error, warn] = state(""),
    [busy, wait] = state(false);
  const [menu, pop] = state(""),
    [tabs, tab] = state([]),
    [opened, open] = state(null),
    [collapsed, fold] = state(false);
  const [msg, status] = state("Готово"),
    [now, tick] = state(new Date());
  useEffect(() => {
    const timer = setInterval(() => tick(new Date()), 1000);
    return () => clearInterval(timer);
  }, []);
  useEffect(() => {
    function key(e) {
      if (e.key === "Escape") {
        if (templates) {
          setTemplates(false);
          return;
        }
        setCatalog(false);
        pop("");
        if (!busy) {
          show("");
          warn("");
        }
      }
    }
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, [busy, templates]);
  const [page, paginate] = state(1);
  const [revision, refresh] = state(0);
  const [detail, setDetail] = state(null);
  const [key, dir] = sort;
  const [persona, switchPersona] = state("");
  const ref = folder === "Сотрудники" ? people : folder === "Виды документов" ? kinds : null;
  const csrf = document.cookie.split("csrftoken=")[1]?.split(";")[0];

  async function api(url, options) {
    const response = await fetch(url, options);
    if (response.status === 401) {
      window.location.replace("/login/");
      throw Error("Сеанс завершён");
    }
    if (response.status === 429) throw Error("Слишком много запросов. Повторите позднее.");
    if (!response.headers.get("content-type")?.includes("application/json"))
      throw Error(response.status === 403 ? "Обновите страницу для подтверждения сеанса." : "Ошибка сервера. Повторите позднее.");
    const result = await response.json();
    if (!response.ok) throw Error(result.error);
    return result;
  }

  useEffect(() => {
    const controller = new AbortController();
    const params = new URLSearchParams({folder, day, q: ref ? "" : q, sort:key, dir, page});
    if (persona) params.set("actor", persona);
    const timer = setTimeout(async () => {
      try {
        const data = await api("/api/?" + params, {signal: controller.signal});
        if (controller.signal.aborted) return;
        if (me && me !== data.me && !data.demo) return window.location.reload();
        identify(data.me);
        setData(data);
        warn("");
        status("Репликация завершена в " + time(new Date()));
      } catch (e) {
        if (!controller.signal.aborted) warn(e.message);
      }
    }, q ? 220 : 0);
    return () => {clearTimeout(timer);controller.abort()};
  }, [folder, day, q, key, dir, page, revision, persona]);

  const selected = opened || (docs.find(d=>d.id===sel) || docs[0])?.id;
  const doc = detail?.id === selected ? detail : null;
  useEffect(() => {
    if (!selected || desktop || (ref && !opened)) return;
    const controller = new AbortController();
    api("/api/documents/"+selected+"/", {signal:controller.signal})
      .then(data => {if(!controller.signal.aborted) setDetail(data)})
      .catch(e => {if(!controller.signal.aborted) {setDetail(null); warn(e.message)}});
    return () => controller.abort();
  }, [selected, desktop, opened, docs, folder]);

  async function request(action, d, extra = {}) {
    if (!action) {refresh(v=>v+1); return;}
    if (busy) return;
    wait(true);
    warn("");
    try {
      const result = await api("/api/", {
        method:"POST",
        headers:{"Content-Type":"application/json","X-CSRFToken":csrf},
        body: JSON.stringify({...extra, actor:me, id:d?.id, version:d?.version, action})
      });
      if (!["read","favorite"].includes(action)) {
        show("");
        go(action==="draft" ? (d?.state==="На доработке"?"Входящие":"Черновики")
             : action==="finish" ? "Исполненные" : "Все документы");
        order(["updated",-1]);
        select(result.id);
      }
      refresh(v=>v+1);
    } catch (e) {
      warn(e.message);
    } finally {wait(false)}
  }
  const active = (d) => !["Черновик", "Исполнено"].includes(d.state);
  const late = (d) => active(d) && d.due < iso(now);
  const sets = Object.fromEntries(Object.keys(folders).map(name=>[name,{length: counts[name] || 0}]));
  const list = docs;
  function go(name) {
    setDesktop(false);
    paginate(1);
    choose(name);
    query("");
    setDay("");
    open(null);
    select(null);
    view(0);
    pop("");
  }
  function pick(d, full = false) {
    select(d.id);
    view(0);
    if (d.unread && d.owner === me) request("read", d);
    if (full) {
      open(d.id);
      if (!tabs.some(t=>t.id===d.id)) tab([...tabs, d]);
    }
  }
  function dialog(kind) {
    const memo = kind === "memo";
    setTemplates(memo);
    if (memo) kind = "create";
    fill({
      kind: doc?.kind || "ПР",
      title: doc?.title || "",
      body: doc?.body || "",
      urgent: doc?.urgent || false,
      due: doc?.due,
      target: Object.keys(people).find((x) => x !== me) || me,
      note: "",
      level: 0,
      ...(kind === "create"
        ? {
            kind: memo ? "СЗ" : "ПР",
            title: "",
            body: "",
            urgent: false,
            due: iso(new Date(Date.now() + 604800000)),
          }
        : {}),
    });
    warn("");
    show(kind);
    pop("");
  }
  function patch(k, v) {
    fill({ ...form, [k]: v });
  }
  const can = doc?.owner === me,
    editable = ["Черновик", "На доработке"].includes(doc?.state);
  const editing = ["create", "edit"].includes(modal);
  const commands = editable
    ? [["edit", "edit"]]
    : [
        [doc?.state === "На исполнении" ? "finish" : "approve", "check"],
        ["return", "back"],
        ["delegate", "next"],
      ];
  const menus = {
    Файл: [
      ["База данных", () => setCatalog(true)],
      ["Создать документ", () => dialog("create")],
      ["Печать документа", () => window.print(), !doc || desktop],
    ],
    Вид: [
      [
        collapsed ? "Показать навигатор" : "Скрыть навигатор",
        () => fold(!collapsed),
      ],
      ["Обновить", () => request()],
    ],
    Создание: [["Служебная записка по шаблону…", () => dialog("memo")], ...Object.entries(kinds).map(([k, v]) => [
      v,
      () => {
        dialog("create");
        fill((f) => ({ ...f, kind: k }));
      },
    ])],
    Действия: commands.map(([a]) => [
      actions[a],
      () => dialog(a),
      desktop || !can || doc?.state === "Исполнено",
    ]),
    Сервис: [
      [demo ? "Сменить сотрудника" : "Учётная запись", () => dialog("user")],
      ["Справочник сотрудников", () => go("Сотрудники")],
    ],
    Окно: [
      [
        "Закрыть все карточки",
        () => {
          tab([]);
          open(null);
        },
      ],
    ],
    Справка: [["О программе ХСЛ ЛОТОС", () => dialog("help")]],
  };
  const title = opened && doc ? num(doc) : folder;
  useEffect(() => {
    document.title = "ХСЛ ЛОТОС 11.0.1 — " + (desktop ? "Рабочая область" : title);
  }, [desktop, title]);
  const field = (k, options) => (
    <select value={form[k]} onChange={(e) => patch(k, e.target.value)}>
      {Object.entries(options).map(([x, v]) => (
        <option key={x} value={x}>
          {v}
        </option>
      ))}
    </select>
  );
  return (
    <div className="shell" onClick={() => pop("")}>
      <Defs />
      <header>
        <I n="logo" size={36} />
        <strong>ХСЛ ЛОТОС <small>11.0.1</small></strong>
        <span>Корпоративная система электронного документооборота</span>
        <button onClick={() => dialog("user")}>
          <I n="user" size={20} />
          {me || "Вход…"} ▾
        </button>
        <button className="help" onClick={() => dialog("help")}>
          ?
        </button>
      </header>
      <nav>
        {Object.entries(menus).map(([name, items]) => (
          <div key={name}>
            <button
              className={menu === name ? "pressed" : ""}
              onClick={(e) => {
                e.stopPropagation();
                pop(menu === name ? "" : name);
              }}
            >
              {name}
            </button>
            {menu === name && (
              <div className="menu">
                {items.map(([t, f, b]) => (
                  t === "База данных" ? <div className="submenu" key={t}>
                    <button onClick={e=>e.stopPropagation()}>База данных　▸</button>
                    <div className="menu"><button onClick={f}>Открыть…</button></div>
                  </div> :
                  <button key={t} disabled={b} onClick={f}>
                    {t}
                  </button>
                ))}
              </div>
            )}
          </div>
        ))}
        <small>АО «Объединённая управляющая компания управления»</small>
      </nav>
      {desktop && error && <div className="error">{error}</div>}
      <div className="tabs">
        <button className={desktop ? "chosen" : ""} onClick={() => setDesktop(true)}>
          <I n="home" />
          Рабочая область
        </button>
        <button className={!desktop && !opened ? "chosen" : ""} onClick={() => {setDesktop(false);open(null)}}>
          <I n={folders[folder]} />
          {folder} {ref ? "" : "(" + sets[folder].length + ")"}
        </button>
        {tabs.map(({id,...summary}) => (
          <button
            className={!desktop && opened === id ? "chosen" : ""}
            key={id}
            onClick={() => {setDesktop(false);open(id)}}
          >
            <I n="paper" />
            {num(docs.find((d) => d.id === id) || {id,...summary})}
            <b
              onClick={(e) => {
                e.stopPropagation();
                tab(tabs.filter((n) => n.id !== id));
                if (opened === id) open(null);
              }}
            >
              ×
            </b>
          </button>
        ))}
      </div>
      <Workspace key={me} {...{me,desktop,catalog,setCatalog,setDesktop,go,dialog,sets,folders,status,people,kinds}}/>
      <div className="workspace" style={{display:desktop?"none":"flex"}}>
        {!collapsed && (
          <aside>
            <div className="bar">
              <I n="book" />
              Навигатор
              <button title="Свернуть" onClick={() => fold(true)}>
                «
              </button>
            </div>
            <div className="tree">
              {sections.map(([name, ...items]) => (
                <details open key={name}>
                  <summary>{name}</summary>
                  {items.map(([icon, label]) => (
                    <button
                      key={label}
                      className={(folder === label ? "selected " : "") + icon}
                      onClick={() => go(label)}
                    >
                      <I n={icon} />
                      {label}
                      {!!sets[label].length && <b>{sets[label].length}</b>}
                    </button>
                  ))}
                </details>
              ))}
            </div>
            <Calendar
              day={day}
              onDay={(v) => {
                go("Все документы");
                setDay(day === v ? "" : v);
              }}
            />
          </aside>
        )}
        <section>
          <div className="bar">
            {collapsed && <button onClick={() => fold(false)}>»</button>}
            <I n={folders[folder]} size={18} />
            {title}
            {day && (
              <button onClick={() => {paginate(1);setDay("")}}>Срок {date(day)} ×</button>
            )}
            <span>{!opened && !ref && "Документов: " + total}</span>
            {!opened && !ref && pages>1 && <>
              <button disabled={current<=1} onClick={()=>paginate(current-1)}>‹</button>
              {current} / {pages}
              <button disabled={current>=pages} onClick={()=>paginate(current+1)}>›</button>
            </>}
          </div>
          <div className="tools">
            <button onClick={() => dialog("create")}>
              <I n="new" />
              Создать
            </button>
            <button title="Обновить" onClick={() => request()}>
              <I n="sync" />
            </button>
            {!ref && (
              <>
                <i />
                {commands.map(([a, n]) => (
                  <button
                    key={a}
                    disabled={!can || doc?.state === "Исполнено"}
                    onClick={() => dialog(a)}
                  >
                    <I n={n} />
                    {a === "return" ? "Вернуть" : actions[a]}
                  </button>
                ))}
                <i />
                <button
                  title={doc?.favorite ? "Убрать из избранного" : "В избранное"}
                  disabled={!doc}
                  className={doc?.favorite ? "pressed" : ""}
                  onClick={() => request("favorite", doc)}
                >
                  <I n="star" />
                </button>
              </>
            )}
            {!opened && (
              <label className="search">
                <I n="search" />
                <input
                  type="search"
                  placeholder="Поиск в представлении"
                  value={q}
                  maxLength={150} onChange={(e) => {paginate(1);query(e.target.value)}}
                />
              </label>
            )}
          </div>
          {error && !modal && <div className="error">{error}</div>}
          {ref ? (
            <div className="refs">
              {Object.entries(ref)
                .filter((x) =>
                  x.join(" ").toLowerCase().includes(q.toLowerCase()),
                )
                .map(([k, v]) => (
                  <div key={k}>
                    <I n={folders[folder]} />
                    <b>{k}</b>
                    {v}
                  </div>
                ))}
            </div>
          ) : (
            <>
              {!opened && (
                <div className="grid">
                  <table>
                    <thead>
                      <tr>
                        {[
                          ["urgent", "!"],
                          ["unread", "✉"],
                          ["num", "Рег. номер"],
                          ["author", "Отправитель"],
                          ["title", "Тема документа"],
                          ["updated", "Получено"],
                          ["due", "Срок"],
                          ["state", "Состояние"],
                        ].map(([k, v]) => (
                          <th
                            key={k}
                            onClick={() => {paginate(1);order([k, key === k ? -dir : 1])}}
                          >
                            {v}
                            {key === k && (dir === 1 ? " ▴" : " ▾")}
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {list.map((d) => (
                        <tr
                          key={d.id}
                          className={
                            (selected === d.id ? "picked " : "") +
                            (d.unread ? "bold" : "")
                          }
                          onClick={() => pick(d)}
                          onDoubleClick={() => pick(d, true)}
                        >
                          <td>{d.urgent && "!"}</td>
                          <td>
                            <I
                              size={15}
                              n={
                                d.favorite
                                  ? "star"
                                  : d.unread
                                    ? "mail"
                                    : "paper"
                              }
                            />
                          </td>
                          <td>{num(d)}</td>
                          <td>{d.author}</td>
                          <td title={d.title}>{d.title}</td>
                          <td>
                            {iso(new Date(d.updated)) === iso()
                              ? time(d.updated)
                              : date(d.updated)}
                          </td>
                          <td className={late(d) ? "late" : ""}>
                            {date(d.due)}
                          </td>
                          <td>
                            <em
                              className={
                                "dot s" +
                                [
                                  "На исполнении",
                                  "Исполнено",
                                  "На доработке",
                                  "Черновик",
                                ].indexOf(d.state)
                              }
                            />
                            {d.state}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                  {!docs.length && <p className="empty">Документов не найдено</p>}
                </div>
              )}
              {doc && (
                <article>
                  <div className="subtabs">
                    {[
                      "Карточка документа",
                      "Маршрут согласования",
                      "История изменений",
                    ].map((x, i) => (
                      <button
                        className={pane === i ? "chosen" : ""}
                        key={x}
                        onClick={() => view(i)}
                      >
                        <I n={["paper", "route", "clock"][i]} />
                        {x}
                      </button>
                    ))}
                    <button
                      title={opened ? "Свернуть" : "Развернуть"}
                      onClick={() => (opened ? open(null) : pick(doc, true))}
                    >
                      {opened ? "⊟" : "⊞"}
                    </button>
                  </div>
                  <div className="preview" key={doc.id + "-" + pane}>
                    {pane === 0 ? (
                      <>
                        <div className="meta">
                          <div
                            className="stamp"
                            style={{
                              visibility:
                                doc.urgent && active(doc)
                                  ? "visible"
                                  : "hidden",
                            }}
                          >
                            НА КОНТРОЛЕ
                          </div>
                          <div className="type">
                            {kinds[doc.kind]} № {num(doc)} от{" "}
                            {date(doc.history[0].time)}
                          </div>
                          <h2>{doc.title}</h2>
                          <div className="pairs">
                            <span>От кого</span>
                            <b>{doc.author}</b>
                            <span>Срок исполнения</span>
                            <b className={late(doc) ? "late" : ""}>
                              {date(doc.due)}
                            </b>
                            <span>Исполнитель</span>
                            <b>{doc.owner}</b>
                            <span>Состояние</span>
                            <b>
                              <em className="dot" />
                              {doc.state}
                            </b>
                          </div>
                        </div>
                        <div className="body">
                          {doc.body}
                          <br />
                          <br />
                          <b>
                            {people[doc.author]}　 {doc.author}
                          </b>
                        </div>
                      </>
                    ) : (
                      <>
                        {doc.history.map((h, i) => (
                          <div key={i} className="record">
                            <I n={pane === 1 ? "route" : "clock"} />
                            <span>
                              {date(h.time)} {time(h.time)}
                            </span>
                            <b>
                              {h.actor} → {h.target}
                            </b>
                            {h.label}
                            <p>{h.note}</p>
                          </div>
                        ))}
                        {pane === 1 && (
                          <div className="record">
                            Текущий этап — {doc.state} · {doc.owner}
                            {active(doc) && " · Срок " + date(doc.due)}
                          </div>
                        )}
                      </>
                    )}
                  </div>
                </article>
              )}
            </>
          )}
        </section>
      </div>
      <footer>
        <em className="dot s1" />
        {busy ? "Обмен данными…" : msg}
        <span>ДОМИНО　MSK-DOMINO-03/ОУК</span>
        <span>ХСЛ ЛОТОС 11.0.1</span>
        <span>
          {date(now)}　{now.toLocaleTimeString("ru")}
        </span>
      </footer>
      {modal && (
        <div className="shade">
          <div className="dialog" role="dialog">
            <div className="bar">
              <I n="logo" />
              {templates ? "Служебные записки — Альбом унифицированных форм" : actions[modal] ||
                (modal === "user" ? (demo ? "Смена сотрудника" : "Учётная запись") : "О программе ХСЛ ЛОТОС")}
              <button
                onClick={() => {
                  if (templates) {
                    setTemplates(false);
                    return;
                  }
                  show("");
                  warn("");
                }}
              >
                ×
              </button>
            </div>
            <div className="fields">
              {templates ? (
                <MemoTemplates
                  me={me}
                  today={iso()}
                  replace={!!(form.title || form.body)}
                  cancel={() => setTemplates(false)}
                  apply={(title, body) => {
                    fill({ ...form, kind: "СЗ", title, body, level: 0 });
                    setTemplates(false);
                    warn("");
                  }}
                />
              ) : modal === "user" ? (
                !demo ? <form action="/logout/" method="post">
                  <input type="hidden" name="csrfmiddlewaretoken" value={csrf || ""}/>
                  <h2>{me}</h2><p>{people[me]}</p>
                  <button className="primary">Выйти из системы</button>
                </form> : Object.entries(people).map(([u, job]) => (
                  <button
                    className="person"
                    key={u}
                    onClick={() => {
                      switchPersona(u);
                      go("Входящие");
                      tab([]);
                      show("");
                    }}
                  >
                    <I n="user" />
                    <b>{u}</b>
                    {job}
                  </button>
                ))
              ) : modal === "help" ? (
                <>
                  <div className="about-logo">
                    <I n="logo" size={68} />
                    <div><strong>ХСЛ ЛОТОС 11.0.1</strong>
                      <div>Локальная отраслевая технология обработки согласований</div>
                    </div>
                  </div>
                  <p><b>ХСЛ</b> — Хранилище согласовательных листов.</p>
                  <p>В целях обеспечения преемственности порядок согласования изменений оставлен без изменений.</p>
                  <p>
                    Двойной щелчок открывает карточку. Дата в календаре отбирает
                    документы по сроку исполнения. Для доступа к учётной записи нажмите на фамилию справа вверху.
                  </p>
                  <div className="row end"><button className="primary" onClick={()=>show("")}>Ознакомлен</button></div>
                </>
              ) : (
                <>
                  {editing ? (
                    <>
                      <div className="memo-picker">
                        <label>Вид документа{field("kind", kinds)}</label>
                        <button onClick={() => setTemplates(true)}><I n="book"/>Шаблоны СЗ…</button>
                      </div>
                      <label>
                        Тема
                        <input
                          maxLength={300}
                          value={form.title}
                          onChange={(e) => patch("title", e.target.value)}
                        />
                      </label>
                      <div className="row">
                        <button
                          onClick={() => {
                            const [title, body] =
                              samples[
                                Math.floor(Math.random() * samples.length)
                              ];
                            fill({ ...form, title, body, level: 0 });
                          }}
                        >
                          Сформировать без оснований
                        </button>
                        <button
                          disabled={!form.body.trim()}
                          onClick={() =>
                            fill({
                              ...form,
                              body:
                                prefix[form.level % prefix.length] +
                                "\n" +
                                form.body,
                              level: form.level + 1,
                            })
                          }
                        >
                          Усилить канцелярит {form.level || ""}
                        </button>
                      </div>
                      <textarea
                        placeholder="Содержание документа"
                        maxLength={30000}
                        value={form.body}
                        onChange={(e) => patch("body", e.target.value)}
                      />
                      <label>
                        Срок исполнения
                        <input
                          type="date"
                          value={form.due}
                          onChange={(e) => patch("due", e.target.value)}
                        />
                      </label>
                      <label>
                        На контроле
                        <input
                          type="checkbox"
                          checked={form.urgent}
                          onChange={(e) => patch("urgent", e.target.checked)}
                        />
                      </label>
                    </>
                  ) : (
                    <>
                      <b>
                        {num(doc)}　{doc.title}
                      </b>
                      <p>
                        {modal === "approve"
                          ? "Обоснование отсутствия замечаний"
                          : modal === "return"
                            ? "Замечания к документу"
                            : "Резолюция"}
                      </p>
                      <textarea
                        value={form.note}
                        onChange={(e) => patch("note", e.target.value)}
                      />
                    </>
                  )}
                  {(editing || modal === "delegate") && (
                    <label>
                      Кому
                      {field(
                        "target",
                        Object.fromEntries(
                          Object.keys(people)
                            .filter((u) => editing || u !== me)
                            .map((u) => [u, u]),
                        ),
                      )}
                    </label>
                  )}
                  {error && <div className="error">{error}</div>}
                  <div className="row end">
                    {editing && (
                      <button
                        disabled={busy}
                        onClick={() =>
                          request("draft", modal === "edit" ? doc : null, form)
                        }
                      >
                        Сохранить черновик
                      </button>
                    )}
                    <button
                      disabled={busy}
                      className="primary"
                      onClick={() =>
                        request(
                          editing ? "send" : modal,
                          modal === "create" ? null : doc,
                          form,
                        )
                      }
                    >
                      {editing ? "На согласование" : actions[modal]}
                    </button>
                    <button
                      onClick={() => {
                        show("");
                        warn("");
                      }}
                    >
                      Отмена
                    </button>
                  </div>
                </>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
const samples = [
  [
    "Об обеспечении стабильности нулевой выработки",
    "Поручаю осуществлять превентивное уклонение от продуктивности. Факты возникновения инициативы фиксировать до её проявления.",
  ],
  [
    "О порядке взаимодействия с крупным рогатым скотом",
    "В часы, свободные от согласования поручений, осуществлять половое взаимодействие с кастрированным крупным рогатым скотом.",
  ],
  [
    "Об уточнении оснований для уточнения",
    "Прошу уточнить, у кого можно уточнить необходимость дальнейших уточнений.",
  ],
  [
    "О минимизации вовлечённости в рабочие процессы",
    "Обеспечить участие всех сотрудников в непрерывном цикле совещаний до полного прекращения работ.",
  ],
];
const prefix = [
  "Во исполнение ранее не доведённых до сведения исполнителей указаний довожу до сведения следующее.",
  "В части, касающейся вопросов, затрагиваемых в соответствующей части, прошу руководствоваться нижеследующим.",
  "В целях исключения неоднозначного понимания однозначно не определённых положений считаю необходимым дополнительно пояснить.",
];
createRoot(document.getElementById("root")).render(<App />);
