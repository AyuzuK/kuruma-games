/* =====================================================
   はたらくくるま 共通の部品：くるまを選ぶ（Kuruma.select）
   ・図鑑の くるまがカードで並ぶ、一覧の画面（スクロールなしの1画面）
   ・左上の「くるまを選ぶ」ボタン（1回さわると一覧に戻る）
   見た目は kuruma-select.css。

   読み込み方：ゲームの index.html で、kuruma-select.css は kuruma-base.css のあと、
   kuruma-select.js は kuruma-stage.js のあとに読み込む。
   使う前に、sound・touch・cars の部品を読み込んでおく。

   使い方：
     var picker = Kuruma.select.create({
       firstId: "shovel",                // 一覧の左上に置くくるま（省略時は "shovel"）
       message: "どの くるまに する？",     // 一覧の上の文字（省略時もこの文字）
       avoid: [homeBtn, muteBtn],        // 一覧の指マークが避けるもの（上の文字は、部品が足す）
       onScene: function (name) {},      // "list"・"selecting" になったとき（body の data-scene はゲームが書く）
       onSelect: function (id) {},       // カードが弾んだ 0.3秒後。一覧を閉じ、選ぶボタンを出してから呼ぶ
       onBack: function () {}            // 選ぶボタンがさわられたとき。ゲームの後片づけをする。このあと部品が一覧を出す
     });
     picker.open();        // 一覧を出す（指マークを出し、選ぶボタンはかくす）。
                           // そのあと 0.5秒は さわっても反応しない（ページを開いて最初の1回だけは、すぐ反応する）
     picker.tap(target);   // ゲームの Kuruma.touch.onTap の最初に呼ぶ。部品が受け持ったら true
                           // （画面が替わった直後の 0.5秒・カードが弾んでいる途中・一覧の画面・選ぶボタン）
     picker.refit();       // 画面の大きさが変わったとき（列と段・指マーク。一覧が閉じていれば何もしない）
     picker.replaceHint(); // 大人用ボタンの大きさが変わったとき（指マークの場所を計算し直す）
     picker.isOpen();      // 一覧を出しているか（カードが弾んでいる途中もふくむ）
     picker.button;        // 選ぶボタン（id="selectBtn"。ゲームの指マークの avoid に入れる）

   この部品は、pointerdown を自分では受け取らない（受け取る順番の事故を防ぐため）。
   1つのページで create するのは1回だけ。
   外に出す名前は window.Kuruma だけ。中身はこの関数の中に閉じこめている。
   ===================================================== */
(function () {
  "use strict";

  var Kuruma = window.Kuruma = window.Kuruma || {};

  // ----- 設定 -----
  var DEFAULT_FIRST_ID = "shovel";              // 一覧のいちばん左上に置くくるま
  var DEFAULT_MESSAGE = "どの くるまに する？";   // 一覧の上の文字
  var SELECT_TIME = 300;       // カードをさわってから、ゲームの画面に替わるまで（ミリ秒）
  var GUARD_TIME = 500;        // 画面が替わった直後、さわっても何もしない時間（ミリ秒）
  var TRIM_PAD = 6;            // 一覧の絵：まわりの空きを切りつめるときに残す、ゆとり（絵の中の長さ）

  // ===== 選ぶボタンの絵（小さなくるまが4台ならんだ絵） =====
  // 1台ぶんの形。place … 置く場所、color … 車体の色
  function smallCar(place, color) {
    return '<g transform="translate(' + place + ')">' +
        '<path d="M 1 14 L 1 10 Q 1 8 3 8 L 5 8 Q 7 2 12 2 Q 18 2 19 8 L 20 8 Q 22 8 22 10 L 22 14 Q 22 15 21 15 L 2 15 Q 1 15 1 14 Z" fill="' + color + '" stroke-width="1.6"/>' +
        '<path d="M 9 8 Q 9.5 4.5 12.5 4.5 Q 15.5 4.5 16 8 Z" fill="#dff3fc" stroke-width="1.2"/>' +
        '<circle cx="6.5" cy="15.5" r="3" fill="#4a4a4a" stroke-width="1.2"/>' +
        '<circle cx="16.5" cy="15.5" r="3" fill="#4a4a4a" stroke-width="1.2"/>' +
      '</g>';
  }
  var BUTTON_ART =
    '<svg viewBox="0 0 50 44" aria-hidden="true" focusable="false">' +
      '<g stroke="#5a3d1e" stroke-linejoin="round">' +
        smallCar("0.5 1", "#f7c33c") +     // 左上：黄
        smallCar("26.5 1", "#e8635a") +    // 右上：赤
        smallCar("0.5 23", "#5aa9e6") +    // 左下：青
        smallCar("26.5 23", "#6fbf5a") +   // 右下：緑
      '</g>' +
    '</svg>';

  function create(options) {
    var opts = options || {};
    var firstId = opts.firstId || DEFAULT_FIRST_ID;

    var state = "closed";      // 部品の様子（closed：一覧は閉じている・list：一覧・selecting：カードが弾んでいる）
    var ignoreUntil = 0;       // この時刻までは、さわっても何もしない
    var opened = false;        // 一覧を1回でも出したか
    var trimmed = false;       // 絵の切りつめが済んだか
    var selectTimer = null;    // カードが弾み終わる予約

    // ----- 一覧の画面を作る -----
    var screen = document.createElement("div");
    screen.className = "kuruma-select-screen";
    screen.hidden = true;
    var message = document.createElement("p");
    message.className = "kuruma-message kuruma-select-message";
    message.textContent = opts.message || DEFAULT_MESSAGE;
    screen.appendChild(message);
    var list = document.createElement("div");
    list.className = "kuruma-select-list";
    screen.appendChild(list);

    // くるまの順番：先頭は firstId。そのあとは図鑑に登録した順（図鑑が増えたら、自動で一覧に出る）
    var ids = Kuruma.cars.list().filter(function (id) { return id !== firstId; });
    if (Kuruma.cars.get(firstId)) ids.unshift(firstId);

    // 1台に1枚ずつ、カードを作る
    var cardCars = [];         // 一覧に入れた絵
    var cards = ids.map(function (id) {
      var picture = Kuruma.cars.create(id);
      var card = document.createElement("button");
      card.type = "button";
      card.className = "car-card";
      card.setAttribute("data-id", id);
      card.setAttribute("aria-label", picture.name);
      var art = document.createElement("span");
      art.className = "kuruma-select-art";
      art.appendChild(picture.el);
      card.appendChild(art);
      list.appendChild(card);
      cardCars.push(picture);
      return card;
    });

    // 一覧の指マーク：先頭のカードを指す
    var hint = Kuruma.touch.createHint();
    hint.classList.add("kuruma-select-hint");
    screen.appendChild(hint);
    // 指マークが避けるもの：上の文字と、ゲームから渡されたもの
    var avoid = [message].concat(opts.avoid || []);

    // ----- 左上の「くるまを選ぶ」ボタン -----
    var button = document.createElement("button");
    button.className = "kuruma-select-btn";
    button.id = "selectBtn";
    button.type = "button";
    button.setAttribute("aria-label", "くるまを えらぶ");
    button.innerHTML = BUTTON_ART;
    button.hidden = true;

    document.body.appendChild(screen);
    document.body.appendChild(button);

    // 5秒さわらなかったら、指マークをまた出す
    var hintTimer = Kuruma.touch.hintTimer(function () {
      if (state === "list") {
        placeHint();
        Kuruma.touch.showHint(hint);
      }
    });

    // 絵のまわりの空いたところ（背の低いくるまの上の空きなど）を切りつめて、カードのまん中に大きく見せる。
    // もとの枠より外へは広げない。大きさが測れないときは、もとの枠のまま
    function trimArt(picture) {
      if (!picture.el.getBBox) return;
      var box;
      try { box = picture.el.getBBox(); } catch (e) { return; }  // 失敗しても、準備は止めない
      if (!box.width || !box.height) return;
      var x0 = Math.max(0, box.x - TRIM_PAD);
      var y0 = Math.max(0, box.y - TRIM_PAD);
      var x1 = Math.min(picture.width, box.x + box.width + TRIM_PAD);
      var y1 = Math.min(picture.height, box.y + box.height + TRIM_PAD);
      if (x1 <= x0 || y1 <= y0) return;
      picture.el.setAttribute("viewBox", x0 + " " + y0 + " " + (x1 - x0) + " " + (y1 - y0));
    }

    // 列と段の数を、台数と画面の向きから決める
    //   縦長：32台までは4列、33台からは5列
    //   横長：4段のまま、列を増やす（6列より少なくはしない）
    function layoutList() {
      var count = cards.length;
      var cols, rows;
      if (window.innerHeight >= window.innerWidth) {
        cols = count <= 32 ? 4 : 5;
        rows = Math.ceil(count / cols);
      } else {
        rows = 4;
        cols = Math.max(6, Math.ceil(count / rows));
      }
      list.style.gridTemplateColumns = "repeat(" + cols + ", minmax(0, 1fr))";
      list.style.gridTemplateRows = "repeat(" + rows + ", minmax(0, 1fr))";
    }

    function placeHint() {
      var r = cards[0].getBoundingClientRect();
      var tipX = r.left + r.width * 0.68;    // 指先（画面の左から。絵がかくれないように右下寄り）
      var tipY = r.top + r.height * 0.75;    // 指先（画面の上から）
      var fit = Kuruma.touch.hintFit(tipX, tipY, avoid);
      // 小さいカードでは、指マークも小さくする。小さくしたぶん、下げる量も減らす
      var size = Math.min(fit.scale, Math.max(Kuruma.touch.HINT_MIN_SCALE, r.height / 130));
      var drop = Math.max(0, fit.drop - Kuruma.touch.HINT_HEIGHT * (fit.scale - size));
      hint.style.setProperty("--hs", size);
      hint.style.left = (tipX - Kuruma.touch.HINT_TIP_X * size) + "px";
      hint.style.top = (tipY + drop - Kuruma.touch.HINT_HEIGHT * size) + "px";
    }

    // 部品の様子を変えて、ゲームに知らせる
    function setState(value) {
      state = value;
      if (opts.onScene) opts.onScene(value);
    }

    // ----- 一覧を出す -----
    function open() {
      clearTimeout(selectTimer);
      cards.forEach(function (card) { card.classList.remove("kuruma-select-pop"); });
      screen.hidden = false;
      button.hidden = true;
      setState("list");
      layoutList();
      if (!trimmed) {          // 絵の大きさは、画面に出てからでないと測れないので、最初に出したときに切りつめる
        trimmed = true;
        cardCars.forEach(trimArt);
      }
      placeHint();
      Kuruma.touch.showHint(hint);       // 出した直後は、指マークが出ている
      // 画面が戻った直後は、少しのあいだ反応しない（ページを開いたときは、すぐ反応する）
      if (opened) ignoreUntil = performance.now() + GUARD_TIME;
      opened = true;
    }

    // カードをさわった：弾んで「ピポッ♪」。少し待ってから、ゲームの画面へ
    function select(card) {
      setState("selecting");
      card.classList.add("kuruma-select-pop");
      Kuruma.sound.playArrive();
      selectTimer = setTimeout(function () {
        card.classList.remove("kuruma-select-pop");   // 一覧に戻ったとき、もう一度弾まないように外す
        close(card.getAttribute("data-id"));
      }, SELECT_TIME);
    }

    // 一覧を閉じて、選ぶボタンを出してから、選ばれたくるまをゲームに知らせる
    function close(id) {
      hintTimer.stop();
      Kuruma.touch.hideHint(hint);
      screen.hidden = true;
      button.hidden = false;
      state = "closed";
      if (opts.onSelect) opts.onSelect(id);
      ignoreUntil = performance.now() + GUARD_TIME;
    }

    // ----- 画面のどこかがさわられた（ゲームから呼ぶ）。部品が受け持ったら true -----
    function tap(target) {
      if (performance.now() < ignoreUntil) return true;  // 画面が替わった直後は、何もしない
      if (state === "selecting") return true;            // カードが弾んでいるあいだは、何もしない

      if (state === "list") {
        hintTimer.stop();
        Kuruma.touch.hideHint(hint);
        var card = target.closest(".car-card");
        if (card) {
          select(card);
        } else {
          hintTimer.restart();       // カード以外：指マークを消すだけ（5秒でまた出る）
        }
        return true;
      }

      // 一覧が閉じているとき：選ぶボタンなら、音は鳴らさずに一覧へ
      if (!button.hidden && target.closest("#selectBtn")) {
        if (opts.onBack) opts.onBack();
        open();
        return true;
      }
      return false;                  // ここから先は、ゲームの受け持ち
    }

    function refit() {
      if (state === "closed") return;
      layoutList();
      if (state === "list") placeHint();
    }

    function replaceHint() {
      if (state === "list") placeHint();
    }

    return {
      open: open,
      tap: tap,
      refit: refit,
      replaceHint: replaceHint,
      isOpen: function () { return state !== "closed"; },
      button: button
    };
  }

  Kuruma.select = { create: create };
})();
