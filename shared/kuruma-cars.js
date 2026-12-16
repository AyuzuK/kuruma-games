/* =====================================================
   はたらくくるま 共通の部品：くるまの図鑑（Kuruma.cars）
   くるまごとに、次のことを書いておく。
     id      … 図鑑の名前（mixer など）
     name    … ひらがなの名前
     color   … 主な色の組（orange・blue・yellow・green・red・white・silver・purple・pink・rainbow・sky・lime・brown・teal など）。
               sky（水色）と lime（きみどり）は、図鑑のアップデート2で足した組。brown（茶）は、アップデート3で足した組。
               teal（青みどり）は、アップデート4で足した組
               A の登場順で、となり合うくるまの色がかぶらないようにするために使う
     width   … 絵の横幅（縦はどのくるまも 220。タイヤ・キャタピラの下は y 215）
     tip     … 指マークの指先を置く場所（絵の中の x, y）
     draw    … 絵（SVG）を作る関数
     workTime… 仕事の動きの長さ（ミリ秒）
     lamp    … true なら、仕事の動きのときにランプが光る（光り方は下の lampOn）
     css     … 仕事の動きの CSS（このファイルが <style> を1つだけページに足して、そこに入れる）
     sound   … 仕事の音（Kuruma.sound の部品で作る）

   絵の決まり：
   ・部品ごとに <g data-part="…"> に分ける。data-part は入れ子にしない
   ・動かすためだけの <g> には data-part を付けず、class を付ける
   ・回る部品は、回る中心へ translate した <g> の中で、中心を (0, 0) にして描き、
     その中の class の <g> を回す（iPhone の Safari で回る中心がずれないように）
   ・部品のふちどりは、その部品の中に持たせる（ほかの部品をかくしても線が途切れない）
   ・clipPath は使う部品の中に置き、id は作るたびにちがう名前にする
   ・ロゴ・文字・顔は描かない
   外に出す名前は window.Kuruma だけ。中身はこの関数の中に閉じこめている。
   ===================================================== */
(function () {
  "use strict";

  var Kuruma = window.Kuruma = window.Kuruma || {};

  var HEIGHT = 220;            // どのくるまも、絵の縦は 220
  var LINE = "#5a3d1e";        // ふちどりの色（こげ茶）

  // ランプの光り方（A-2 のしょうぼうしゃ・きゅうきゅうしゃ・パトカーで使う）
  var LAMP_RISE = 300;         // ゆっくり明るくなる（ミリ秒）。CSS の transition と同じ
  var LAMP_HOLD = 300;         // 光ったままでいる（ミリ秒）
  var LAMP_FADE = 500;         // ゆっくり元に戻る（ミリ秒）。CSS の transition と同じ

  // =====================================================
  // 絵を作るための小さな部品
  // =====================================================

  // 部品の <g>。ふちどりの線の決まり（色・太さ・角の丸さ）を、部品ごとに持たせる
  function part(name, inner) {
    return '<g data-part="' + name + '" stroke="' + LINE + '" stroke-width="3" ' +
      'stroke-linejoin="round" stroke-linecap="round">' + inner + '</g>';
  }

  // 地面の影（くるまの本体ではないので、専用の部品 shadow にする）
  function shadow(cx, rx) {
    return '<g data-part="shadow"><ellipse cx="' + cx + '" cy="214" rx="' + rx +
      '" ry="5" fill="' + LINE + '" opacity="0.25"/></g>';
  }

  // タイヤ1つ（下のはしが y 215。回る中心を (0, 0) にして、.spin を回す）
  //   r … 半径（省略で 22。しょうぼうしゃ・きゅうきゅうしゃ・パトカーは 23）
  function tire(cx, r) {
    r = r || 22;
    return part("tire",
      '<g transform="translate(' + cx + ' ' + (215 - r) + ')"><g class="spin">' +
        '<circle r="' + r + '" fill="#4a4a4a"/>' +
        '<circle r="12" fill="#c8ccd0" stroke-width="2.5"/>' +
        // まん中の点と、回っているのが見えるボルト3つ
        '<g fill="#8a8a8a" stroke="none">' +
          '<circle r="3.5"/>' +
          '<circle cx="0" cy="-8" r="1.8"/>' +
          '<circle cx="6.9" cy="4" r="1.8"/>' +
          '<circle cx="-6.9" cy="4" r="1.8"/>' +
        '</g>' +
      '</g></g>');
  }

  // 前のライト（丸）と、うしろの小さな赤いランプ（光らせない、色だけ）
  function lights(fx, fy, rx, ry) {
    return part("light",
      '<circle cx="' + fx + '" cy="' + fy + '" r="5.5" fill="#fff3c4" stroke-width="2"/>' +
      '<rect x="' + rx + '" y="' + ry + '" width="6" height="10" rx="2" fill="#e86a5a" stroke-width="2"/>');
  }

  // トラックの運転席（右向き。窓1枚）。x0〜x1、y0〜y1 の箱に入る形
  //   c … 色 { main: ふだんの色, light: 明るいところ, shade: 影 }
  function cab(x0, x1, y0, y1, c) {
    var shape =
      "M " + x0 + " " + y1 + " L " + x0 + " " + (y0 + 12) +
      " Q " + x0 + " " + y0 + " " + (x0 + 12) + " " + y0 +
      " L " + (x1 - 26) + " " + y0 +
      " Q " + (x1 - 16) + " " + y0 + " " + (x1 - 13) + " " + (y0 + 10) +
      " L " + (x1 - 2) + " " + (y0 + 40) +
      " Q " + x1 + " " + (y0 + 46) + " " + x1 + " " + (y0 + 54) +
      " L " + x1 + " " + (y1 - 8) +
      " Q " + x1 + " " + y1 + " " + (x1 - 8) + " " + y1 + " Z";
    var win =
      "M " + (x0 + 10) + " " + (y0 + 18) +
      " Q " + (x0 + 10) + " " + (y0 + 12) + " " + (x0 + 16) + " " + (y0 + 12) +
      " L " + (x1 - 27) + " " + (y0 + 12) +
      " Q " + (x1 - 21) + " " + (y0 + 12) + " " + (x1 - 19) + " " + (y0 + 18) +
      " L " + (x1 - 11) + " " + (y0 + 41) +
      " Q " + (x1 - 10) + " " + (y0 + 46) + " " + (x1 - 15) + " " + (y0 + 46) +
      " L " + (x0 + 14) + " " + (y0 + 46) +
      " Q " + (x0 + 10) + " " + (y0 + 46) + " " + (x0 + 10) + " " + (y0 + 42) + " Z";
    return part("cab",
      // 塗り → 明るいところ（屋根の内がわ）→ 影（下）→ ふちどり の順に重ねる
      '<path d="' + shape + '" fill="' + c.main + '" stroke="none"/>' +
      '<path d="M ' + (x0 + 7) + ' ' + (y0 + 18) + ' Q ' + (x0 + 7) + ' ' + (y0 + 7) + ' ' + (x0 + 16) + ' ' + (y0 + 7) +
        ' L ' + (x1 - 28) + ' ' + (y0 + 7) + '" fill="none" stroke="' + c.light + '" stroke-width="5"/>' +
      '<path d="M ' + (x0 + 7) + ' ' + (y1 - 7) + ' L ' + (x1 - 8) + ' ' + (y1 - 7) +
        '" fill="none" stroke="' + c.shade + '" stroke-width="7"/>' +
      '<path d="' + shape + '" fill="none"/>' +
      // 窓と、ガラスに見せる白いななめの線（運転席の中の人は描かない）
      '<path d="' + win + '" fill="#bfe4f5" stroke-width="2.5"/>' +
      '<g fill="none" stroke="#ffffff" stroke-width="4" opacity="0.7">' +
        '<path d="M ' + (x0 + 20) + ' ' + (y0 + 40) + ' L ' + (x0 + 32) + ' ' + (y0 + 18) + '"/>' +
        '<path d="M ' + (x0 + 31) + ' ' + (y0 + 40) + ' L ' + (x0 + 43) + ' ' + (y0 + 18) + '"/>' +
      '</g>' +
      // ドアの取っ手と、前の面のさかい目
      '<rect x="' + (x0 + 12) + '" y="' + (y0 + 56) + '" width="13" height="4" rx="2" fill="' + LINE + '" stroke="none"/>' +
      '<path d="M ' + (x1 - 10) + ' ' + (y0 + 54) + ' L ' + (x1 - 10) + ' ' + (y1 - 12) + '" fill="none" stroke-width="1.5"/>');
  }

  // トラックの台（車体の下の灰色の台）と、前のバンパー
  function chassis(x0, x1) {
    var w = x1 - x0;
    return part("body",
      '<rect x="' + x0 + '" y="167" width="' + w + '" height="23" rx="7" fill="#8a8f96" stroke="none"/>' +
      '<path d="M ' + (x0 + 7) + ' 184 L ' + (x1 - 7) + ' 184" fill="none" stroke="#6e737a" stroke-width="5"/>' +
      '<rect x="' + x0 + '" y="167" width="' + w + '" height="23" rx="7" fill="none"/>' +
      '<rect x="' + (x1 - 4) + '" y="173" width="13" height="12" rx="4" fill="#c8ccd0"/>');
  }

  // ----- 屋根のランプと、まわりの光の輪（しょうぼうしゃ・きゅうきゅうしゃ・パトカー） -----
  // ランプ（lamp）：赤い丸＋上半分の白いハイライト＋明るい丸（.lit。ふだんは見えない）
  function lampPart(cx, cy, rx, ry) {
    return part("lamp",
      '<ellipse cx="' + cx + '" cy="' + cy + '" rx="' + rx + '" ry="' + ry + '" fill="#ff4f4f"/>' +
      '<ellipse class="lit" cx="' + cx + '" cy="' + cy + '" rx="' + (rx - 2) + '" ry="' + (ry - 2) + '" fill="#ffd0c8" stroke="none"/>' +
      '<ellipse cx="' + cx + '" cy="' + (cy - ry * 0.45) + '" rx="' + (rx * 0.6) + '" ry="' + (ry * 0.3) + '" fill="#ffffff" opacity="0.5" stroke="none"/>');
  }
  // 光の輪（glow）：くるまの本体ではないので、専用の部品にする。うすい色の丸を2つ重ねる（グラデーションなし）
  //   rx, ry … 横長のランプに合わせた楕円にするときの、外がわの輪の半径（省略すると 丸 r 32）
  function glowPart(cx, cy, rx, ry) {
    if (!rx) {
      return '<g data-part="glow">' +
        '<circle cx="' + cx + '" cy="' + cy + '" r="32" fill="#ffc4bc" opacity="0.25"/>' +
        '<circle cx="' + cx + '" cy="' + cy + '" r="22" fill="#ff8a80" opacity="0.35"/>' +
        '</g>';
    }
    // 内がわの輪は、外がわより 10 小さく
    return '<g data-part="glow">' +
      '<ellipse cx="' + cx + '" cy="' + cy + '" rx="' + rx + '" ry="' + ry + '" fill="#ffc4bc" opacity="0.25"/>' +
      '<ellipse cx="' + cx + '" cy="' + cy + '" rx="' + (rx - 10) + '" ry="' + (ry - 8) + '" fill="#ff8a80" opacity="0.35"/>' +
      '</g>';
  }

  // =====================================================
  // 仕事の音の大きさ（追加修正1）
  //   基準は、走りさる「ブーーン」（Kuruma.sound.playDrive。sawtooth 80→160Hz、大きさ 0.5、700Hz でやわらかく）。
  //   聞きくらべのページで、どの仕事の音も「ブーーン」に対して
  //     250Hz より下を削ったもの（スマホのスピーカーのまね）の平均の大きさ（RMS）0.8〜1.1、
  //     そのままの いちばん大きいところ（ピーク）1.1 以下、3回連打のピーク 1 未満
  //   になるようにする（そのままの RMS などは参考）。
  //   そのために、次のように作っている。
  //   ・エンジンのような音（sawtooth）は「ブーーン」と同じ形（80〜120Hz くらい、700〜950Hz でやわらかく）にする。
  //     スマホでも聞こえる 250〜1000Hz の倍音が、「ブーーン」と同じくらい入る
  //   ・サイレン（400〜960Hz）は、もともとスマホで聞こえる高さなので、そのまま使う
  //   ・「ザーッ」（noise）は、平均の大きさのわりにピークが大きいので、少しだけ使う
  //   ・1つの音の長さ：サイレンの3台は 1.4秒まで、ほかは 0.8秒まで。beginSound に渡す秒数も同じにする
  // =====================================================

  // 色の組み合わせ（ふだん・明るいところ・影）
  var ORANGE = { main: "#f39a3d", light: "#ffb865", shade: "#d97a22" };
  var BLUE   = { main: "#4a90d9", light: "#76b0ea", shade: "#2f6fb4" };
  var GREEN  = { main: "#5cb85c", light: "#82cf7c", shade: "#3f9a44" };
  var RED    = { main: "#e5483c", light: "#f2705f", shade: "#c4352b" };
  var YELLOW = { main: "#f7c33c", light: "#ffd96b", shade: "#e0a52a" };
  var PURPLE = { main: "#9b86d6", light: "#b9a9e6", shade: "#7a66b8" };   // タクシー
  var TOWWHITE = { main: "#f6f8fb", light: "#ffffff", shade: "#c5d0dc" };   // レッカーしゃの運転席（白）
  var SKY    = { main: "#5ec4d6", light: "#8fd8e6", shade: "#3ba3b8" };   // タンクローリーの運転席
  var FIELD_GREEN = { main: "#3fa45b", light: "#6cc47f", shade: "#2e8446" }; // トラクター
  var PINK   = { main: "#ef8fb0", light: "#f7b5cb", shade: "#d46f93" };   // ウイングトラック
  var LIME   = { main: "#9ccc3c", light: "#bde07a", shade: "#7aa82a" };   // カーキャリアー
  var SOFT_RED = { main: "#ec6a5e", light: "#f4928a", shade: "#cc4e43" }; // ゆうびんしゃ（ほかの赤の台より明るいやさしい赤）
  var BROWN  = { main: "#b57644", light: "#cf9468", shade: "#925a32" };   // きっちんかー
  var TEAL   = { main: "#2f9d95", light: "#5cc2b8", shade: "#1f7a74" };   // おふろーどかー

  // =====================================================
  // 図鑑
  // =====================================================
  var defs = {};
  var ids = [];

  // くるまを図鑑に足す（いまは32台。ゲームでの順番は、ゲームの側で決める）
  function add(def) {
    if (!defs[def.id]) ids.push(def.id);
    defs[def.id] = def;
  }

  // 動かす部品の決まり（どのくるまにも共通）
  var COMMON_CSS =
    /* 絵。動く部品が枠から少し出ても切れないように overflow: visible（保険） */
    ".kuruma-car { position: absolute; left: 0; top: 0; display: block; overflow: visible; }\n" +
    /* 回す・動かす <g> は、(0, 0) を中心にする（SVG ではもともと 0 0。念のため書いておく） */
    ".kuruma-car .spin, .kuruma-car .stripe, .kuruma-car .drum-bob, .kuruma-car .bed-tilt," +
    " .kuruma-car .blade-push, .kuruma-car .dirt-squash, .kuruma-car .lid-open { transform-origin: 0 0; }\n" +
    /* 走っているあいだ（.moving が付いているあいだ）、タイヤ・車輪が回る */
    ".moving .kuruma-car .spin { animation: kuruma-kururu 0.5s linear infinite; }\n" +
    ".moving .kuruma-car .spin-fast { animation-duration: 0.3s; }\n" +
    "@keyframes kuruma-kururu { from { transform: rotate(0deg); } to { transform: rotate(360deg); } }\n" +
    /* キャタピラのでこぼこ：点線のずらし位置を 12（でこぼこ 6 ＋ すき間 6）動かして、流れるように見せる */
    ".moving .kuruma-car .tread { animation: kuruma-gotogoto 0.25s linear infinite; }\n" +
    "@keyframes kuruma-gotogoto { from { stroke-dashoffset: 0; } to { stroke-dashoffset: -12; } }\n" +
    /* ランプ（A-2）：@keyframes を使わず、transition で明るさを変える。
       .lamp-on が付くと 0.3秒で明るく、外れると 0.5秒で ゆっくり元に戻る。
       途中でまた .lamp-on が付いても、いまの明るさから明るくなる（暗く戻らない＝点滅しない） */
    ".kuruma-car .lit, .kuruma-car [data-part=\"glow\"] { opacity: 0; transition: opacity " + (LAMP_FADE / 1000) + "s ease-in-out; }\n" +
    ".kuruma-car.lamp-on .lit, .kuruma-car.lamp-on [data-part=\"glow\"] { opacity: 1; transition: opacity " + (LAMP_RISE / 1000) + "s ease-out; }\n" +
    /* 動きを減らす設定では、ランプは はじめから光った形のまま（明るさを変えない） */
    "@media (prefers-reduced-motion: reduce) {\n" +
    "  .kuruma-car .lit, .kuruma-car [data-part=\"glow\"] { opacity: 1; transition: none; }\n" +
    "}\n";

  // 仕事の動きの CSS を、ページに1回だけ足す（くるまごとの CSS は、そのくるまを初めて作るときに足す）
  var styleEl = null;
  var styled = {};
  function ensureStyle(id) {
    if (!styleEl) {
      styleEl = document.createElement("style");
      styleEl.textContent = COMMON_CSS;
      document.head.appendChild(styleEl);
    }
    if (!styled[id] && defs[id] && defs[id].css) {
      styleEl.textContent += defs[id].css;
    }
    styled[id] = true;
  }

  // くるまの絵を作る。返すもの：
  //   el     … <svg> の要素（ゲームの側で、ぷるぷるの箱の中に入れる）
  //   width, height, tip … 図鑑の値
  //   work() … 仕事の動きを1回する（連打したら、最初からやり直す）
  //   sound()… 仕事の音を1つ鳴らす
  var counter = 0;
  function create(id) {
    var def = defs[id];
    if (!def) return null;
    ensureStyle(id);
    counter++;
    var uid = "kuruma" + counter + "-";   // この絵の中の id の先頭に付ける（作るたびにちがう）

    var holder = document.createElement("div");
    holder.innerHTML =
      '<svg class="kuruma-car kc-' + id + '" data-kuruma="' + id + '" viewBox="0 0 ' + def.width + ' ' + HEIGHT + '"' +
      ' width="' + def.width + '" height="' + HEIGHT + '" aria-hidden="true" focusable="false">' +
      def.draw(uid) + '</svg>';
    var svg = holder.firstElementChild;

    var workTimer = null;
    var lampTimer = null;

    // ランプを1回光らせる（transition＋タイマー。3-7 の光り方）
    //   光っている途中・明るくなる途中にさわったら、印を付けたまま、消え始めるまでの時間をのばす。
    //   消えかけの途中なら、印を付け直して、いまの明るさから明るい状態へ戻す
    function lampOn() {
      svg.classList.add("lamp-on");
      clearTimeout(lampTimer);
      lampTimer = setTimeout(function () {
        svg.classList.remove("lamp-on");   // ここから transition で ゆっくり元に戻る
      }, LAMP_RISE + LAMP_HOLD);
    }

    function work() {
      if (def.workTime) {
        // 印を外して、ブラウザに一度反映させてから付け直す（連打しても、最初からやり直せるように）
        svg.classList.remove("kw-on");
        void svg.getBoundingClientRect();
        svg.classList.add("kw-on");
        clearTimeout(workTimer);
        workTimer = setTimeout(function () {
          svg.classList.remove("kw-on");    // 終わったら印を外す（形はもう元に戻っている）
        }, def.workTime + 100);
      }
      if (def.lamp) lampOn();
    }

    return {
      id: id,
      name: def.name,
      el: svg,
      width: def.width,
      height: HEIGHT,
      tip: def.tip,
      work: work,
      sound: function () { if (def.sound) def.sound(); }
    };
  }

  // =====================================================
  // 1. ミキサーしゃ（mixer、横 300）
  //    右に運転席、左に台。台の上に、右下がりに傾いた大きなたまご形のドラム（白にオレンジのしま）
  //    仕事：しまがドラムの中で横に流れて、ドラムが回って見える。ドラムが少しだけ上下にゆれる
  //    いちばん動いたとき（ドラムが 2px 上がったとき）：ドラムの上のはし y 46、左の口のはし x 16 くらい（枠の中。
  //    しまはドラムの形で切りぬいているので、外には出ない）
  // =====================================================
  add({
    id: "mixer",
    name: "みきさーしゃ",
    color: "orange",
    width: 300,
    tip: { x: 150, y: 60 },
    workTime: 600,
    draw: function (uid) {
      var clip = uid + "drum";
      // ななめのしま（平行四辺形）。56 ずつ並べ、56 動くと同じ模様に戻るので、つなぎ目が見えない
      var stripes = "";
      for (var a = -196; a <= 140; a += 56) {
        stripes += '<path d="M ' + (a + 8) + ' -56 L ' + (a + 30) + ' -56 L ' + (a + 2) + ' 56 L ' + (a - 20) + ' 56 Z"/>';
      }
      return shadow(152, 136) +
        // 台と、ドラムを支える足2本（足の上のはしは、ドラムのうしろにかくれる）
        part("body",
          '<path d="M 56 167 L 60 128 L 73 128 L 77 167 Z" fill="#8a8f96"/>' +
          '<path d="M 128 167 L 132 146 L 145 146 L 149 167 Z" fill="#8a8f96"/>' +
          '<rect x="15" y="166" width="275" height="24" rx="7" fill="#8a8f96" stroke="none"/>' +
          '<path d="M 22 184 L 283 184" fill="none" stroke="#6e737a" stroke-width="5"/>' +
          '<rect x="15" y="166" width="275" height="24" rx="7" fill="none"/>' +
          '<rect x="283" y="173" width="13" height="12" rx="4" fill="#c8ccd0"/>') +
        // ドラム：中心 (110, 100)、長い直径 170・短い直径 100、時計回りに 12度（右下がり）
        part("drum",
          '<g class="drum-bob"><g transform="translate(110 100) rotate(12)">' +
            // 左はし（高いほう）の小さな口
            '<rect x="-99" y="-17" width="20" height="34" rx="7" fill="#d97a22"/>' +
            '<clipPath id="' + clip + '"><ellipse rx="85" ry="50"/></clipPath>' +
            '<ellipse rx="85" ry="50" fill="#ffffff" stroke="none"/>' +
            // ドラムの形で切りぬいた中に、しま・影・明るいところを描く
            '<g clip-path="url(#' + clip + ')" stroke="none">' +
              '<g class="stripe" fill="#f39a3d">' + stripes + '</g>' +
              '<ellipse cx="0" cy="40" rx="95" ry="20" fill="' + LINE + '" opacity="0.12"/>' +
              '<ellipse cx="-12" cy="-31" rx="48" ry="9" fill="#ffffff" opacity="0.55"/>' +
            '</g>' +
            '<ellipse rx="85" ry="50" fill="none"/>' +
            '<path d="M 66 -32 Q 78 0 66 32" fill="none" stroke-width="2.5"/>' +
          '</g></g>') +
        cab(210, 290, 95, 195, ORANGE) +
        lights(285, 161, 10, 168) +
        tire(60) + tire(150) + tire(245);
    },
    css:
      ".kc-mixer.kw-on .stripe { animation: kuruma-mixer-stripe 0.6s ease-in-out; }\n" +
      ".kc-mixer.kw-on .drum-bob { animation: kuruma-mixer-bob 0.6s ease-in-out; }\n" +
      "@keyframes kuruma-mixer-stripe { from { transform: translateX(0); } to { transform: translateX(56px); } }\n" +
      "@keyframes kuruma-mixer-bob { 0%, 50%, 100% { transform: translateY(0); } 25%, 75% { transform: translateY(-2px); } }\n",
    // 「ゴロン ゴロン」：低く重い音（追加修正1）。0.75秒
    //   もとの高さを 72→62Hz に下げ、ゆれを ゆっくり（1秒に7回）にした。
    //   高い成分は 800Hz でやわらかく削る（目安の 400Hz まで削ると、スマホで聞こえる 250〜800Hz の倍音が
    //   なくなって、スマホでは小さく聞こえるため。高さそのものは低いので、低く聞こえる）
    //   測った結果（大きさ 0.5 のとき）：「ブーーン」に対して ピーク 1.031、250Hz より下を削ったもの RMS 0.827。
    //   ピークが 1.1 をこえないところまで、1.065倍にした（見込み：ピーク 1.098、削ったもの RMS 0.881）
    sound: function () {
      var S = Kuruma.sound;
      if (!S) return;
      var ctx = S.beginSound(0.75, false);
      if (!ctx) return;
      var t = ctx.currentTime;
      S.rumble(ctx, 72, 62, t, 0.75, 0.532, 800, 7, 0.15, 0.75);   // ゴロン ゴロン（ゆっくりゆれる低い音）
    }
  });

  // =====================================================
  // 2. ダンプカー（dump、横 290）
  //    右に青い運転席、左に灰青の荷台（からっぽ）
  //    仕事：荷台が、うしろの下のちょうつがい (37, 170) を中心に 20度 上がって戻る
  //    上がったとき：荷台の左上の角は x 10 くらい、右上の角は y 55 くらい（枠の中）
  // =====================================================
  var DUMP_BED = "M -5 -59 Q -5 -65 1 -65 L 152 -65 Q 158 -65 158 -59 L 158 -6 Q 158 0 152 0 L 1 0 Q -5 0 -5 -6 Z";
  add({
    id: "dump",
    name: "だんぷかー",
    color: "blue",
    width: 290,
    tip: { x: 140, y: 103 },
    workTime: 600,
    draw: function () {
      return shadow(146, 128) +
        part("bed",
          '<g transform="translate(37 170)"><g class="bed-tilt">' +
            '<path d="' + DUMP_BED + '" fill="#8fa3b8" stroke="none"/>' +
            '<rect x="-1" y="-61" width="155" height="7" rx="3" fill="#b3c3d3" stroke="none"/>' +   // 上のふち（明るい）
            '<rect x="-1" y="-10" width="155" height="6" rx="3" fill="#6d8299" stroke="none"/>' +   // 下（影）
            '<path d="M -5 -52 L 158 -52" fill="none" stroke-width="2"/>' +
            '<path d="M 36 -52 L 36 -4 M 77 -52 L 77 -4 M 118 -52 L 118 -4" fill="none" stroke-width="2.5"/>' + // たての補強
            '<path d="' + DUMP_BED + '" fill="none"/>' +
            '<circle r="5" fill="#c8ccd0" stroke-width="2.5"/>' +   // ちょうつがい
          '</g></g>') +
        chassis(25, 277) +
        cab(200, 280, 95, 195, BLUE) +
        lights(275, 161, 20, 170) +
        tire(60) + tire(140) + tire(235);
    },
    css:
      ".kc-dump.kw-on .bed-tilt { animation: kuruma-dump-bed 0.6s ease-in-out; }\n" +
      "@keyframes kuruma-dump-bed { 0% { transform: rotate(0deg); } 35%, 45% { transform: rotate(-20deg); }" +
      " 80%, 100% { transform: rotate(0deg); } }\n",
    // 「ザザー」：砂利がすべり落ちる音（追加修正1）。0.75秒
    //   荷台がすべる低い「ゴー」（sawtooth 100→80Hz）の上に、帯の広い にごった音（1100Hz・1700Hz のあたり）を重ね、
    //   小さな「つぶ」（短い にごり 0.05秒）を、ばらばらの時刻に7つ足す。どれも だんだん小さくなる。
    //   荷台が上がる「ウィーン」は外した（「ザザー」を聞きやすくするため）
    //   測った結果（0.38・0.18・0.14・0.12 のとき）：ピーク 0.872、250Hz より下を削ったもの RMS 0.858。
    //   1.11倍にした（見込み：ピーク 0.968、削ったもの RMS 0.952）
    sound: function () {
      var S = Kuruma.sound;
      if (!S) return;
      var ctx = S.beginSound(0.75, false);
      if (!ctx) return;
      var t = ctx.currentTime;
      S.tone(ctx, "sawtooth", 100, 80, t, 0.75, 0.422, 750, 0.7);   // ゴー（荷台がすべる低い音）
      S.noise(ctx, t, 0.7, 0.2, 1100, 0.35);                         // ザー
      S.noise(ctx, t + 0.04, 0.62, 0.155, 1700, 0.3);                // ザー（少し高いところ）
      // 「つぶ」の時刻（ばらばらに見えるように決めた並び。毎回同じなので、測った数字も変わらない）
      var grains = [0.08, 0.17, 0.23, 0.34, 0.41, 0.52, 0.6];
      for (var i = 0; i < grains.length; i++) {
        S.noise(ctx, t + grains[i], 0.05, 0.133, i % 2 ? 1400 : 2000);
      }
    }
  });

  // =====================================================
  // 3. ブルドーザー（bulldozer、横 280）
  //    キャタピラ、黄色の車体と運転席、うしろに短い煙突（煙なし）、前に黄色のブレードと小さな土の山
  //    仕事：ブレードが 5px 下がって 8px 前へ押し、土の山が横に広がって低くなり（1.25倍・0.75倍）、元に戻る
  //    いちばん動いたとき：ブレードの右はし x 253 くらい、土の山の右はし x 272 くらい（枠の中）
  // =====================================================
  // キャタピラの形（カプセル形）。まわりの長さが 420（= 12 × 35）なので、でこぼこの流れにつなぎ目が出ない
  var DOZER_TRACK = "M 44 164.5 L 175.46 164.5 A 25 25 0 0 1 175.46 214.5 L 44 214.5 A 25 25 0 0 1 44 164.5 Z";
  // ブレード（付け根 (190, 150) が (0, 0)）。ゆるく丸く曲がった板。下のはしは丸い
  var DOZER_BLADE = "M 16 -26 Q 16 -32 24 -32 L 46 -30 Q 52 -29 50 -23 Q 38 12 52 48 Q 55 58 45 58 L 24 58 Q 16 58 16 50 Z";

  // キャタピラの車輪（大）とローラー（小）
  function dozerWheel(cx) {
    return '<g transform="translate(' + cx + ' 189.5)"><g class="spin">' +
      '<circle r="18" fill="#6e6e6e" stroke="#3a2614" stroke-width="2.5"/>' +
      '<circle r="7" fill="#555555" stroke="none"/>' +
      '<g fill="#8a8a8a" stroke="none">' +
        '<circle cx="0" cy="-11" r="2.2"/><circle cx="9.5" cy="5.5" r="2.2"/><circle cx="-9.5" cy="5.5" r="2.2"/>' +
      '</g></g></g>';
  }
  function dozerRoller(cx) {
    return '<g transform="translate(' + cx + ' 201)"><g class="spin spin-fast">' +
      '<circle r="5.5" fill="#5e5e5e" stroke="#3a2614" stroke-width="2"/>' +
      '<circle cx="0" cy="-2.6" r="1.4" fill="#8a8a8a" stroke="none"/>' +
      '</g></g>';
  }

  add({
    id: "bulldozer",
    name: "ぶるどーざー",
    color: "yellow",
    width: 280,
    tip: { x: 108, y: 44 },
    workTime: 600,
    draw: function () {
      return shadow(142, 128) +
        // ブレードと、それを支えるうで（うでの付け根は車体の内がわ。車体のうしろにかくれる）
        part("blade",
          '<g transform="translate(190 150)"><g class="blade-push">' +
            '<path d="M -10 14 L 22 34" fill="none" stroke-width="9"/>' +
            '<path d="M -10 14 L 22 34" fill="none" stroke="#e0a52a" stroke-width="4"/>' +
            '<rect x="-16" y="-7" width="40" height="14" rx="6" fill="#e0a52a"/>' +
            '<path d="' + DOZER_BLADE + '" fill="#f7c33c" stroke="none"/>' +
            '<path d="M 44 -22 Q 33 12 46 46" fill="none" stroke="#ffd96b" stroke-width="4"/>' +  // 明るいところ
            '<path d="M 22 -24 L 22 50" fill="none" stroke="#e0a52a" stroke-width="5"/>' +      // 影
            '<path d="' + DOZER_BLADE + '" fill="none"/>' +
          '</g></g>') +
        // 運転席（屋根つき、窓2枚）。下のはしは車体のうしろにかくれる
        part("cab",
          '<path d="M 66 127 L 66 56 L 146 56 L 150 127 Z" fill="#f7c33c"/>' +
          '<rect x="74" y="66" width="30" height="44" rx="5" fill="#bfe4f5" stroke-width="2.5"/>' +
          '<path d="M 112 66 L 136 66 Q 140 66 140.4 70 L 143 106 Q 143.3 110 139 110 L 112 110 Z" fill="#bfe4f5" stroke-width="2.5"/>' +
          '<g fill="none" stroke="#ffffff" stroke-width="4" opacity="0.7">' +
            '<path d="M 80 102 L 92 74"/><path d="M 117 102 L 129 74"/>' +
          '</g>' +
          '<rect x="57" y="45" width="98" height="14" rx="6" fill="#f7c33c"/>' +
          '<path d="M 64 50 L 148 50" fill="none" stroke="#ffd96b" stroke-width="4"/>') +
        // 車体と、うしろの短い煙突（煙は出さない）、前の通気口
        part("body",
          '<rect x="40" y="96" width="9" height="28" rx="2.5" fill="#4a4a4a"/>' +
          '<rect x="38" y="92" width="13" height="7" rx="3.5" fill="#4a4a4a"/>' +
          '<rect x="30" y="120" width="160" height="46" rx="12" fill="#f7c33c" stroke="none"/>' +
          '<rect x="36" y="124" width="148" height="6" rx="3" fill="#ffd96b" stroke="none"/>' +
          '<rect x="36" y="156" width="148" height="6" rx="3" fill="#e0a52a" stroke="none"/>' +
          '<rect x="30" y="120" width="160" height="46" rx="12" fill="none"/>' +
          '<g fill="none" stroke-width="3">' +
            '<path d="M 158 134 L 176 134"/><path d="M 158 142 L 176 142"/><path d="M 158 150 L 176 150"/>' +
          '</g>') +
        // キャタピラ（車輪・ローラーもこの中。タイヤの部品は作らない）
        part("track",
          '<path class="tread" d="' + DOZER_TRACK + '" fill="none" stroke="#333333" stroke-width="11"' +
            ' stroke-dasharray="6 6" stroke-linecap="butt"/>' +
          '<path d="' + DOZER_TRACK + '" fill="#454545" stroke="#3a2614"/>' +
          dozerWheel(44) + dozerWheel(175.46) +
          dozerRoller(82) + dozerRoller(110) + dozerRoller(138) +
          '<rect x="66" y="177" width="88" height="10" rx="5" fill="#f7c33c" stroke-width="2.5"/>') +
        // 土の山（くるまの本体ではないので、専用の部品 dirt にする）。下のはしのまん中 (254, 215) が (0, 0)
        part("dirt",
          '<g transform="translate(254 215)"><g class="dirt-squash">' +
            '<path d="M -14 0 Q -15 -9 -8 -13 Q -3 -22 4 -19 Q 12 -16 14 -6 Q 15 -2 14 0 Z" fill="#a9744a" stroke-width="2.5"/>' +
            '<path d="M -4 -16 Q 2 -20 6 -15 Q 8 -12 7 -9 Q 2 -13 -4 -16 Z" fill="#c28a5c" stroke="none"/>' +
          '</g></g>') +
        lights(184, 134, 26, 128);
    },
    css:
      ".kc-bulldozer.kw-on .blade-push { animation: kuruma-dozer-blade 0.6s ease-in-out; }\n" +
      ".kc-bulldozer.kw-on .dirt-squash { animation: kuruma-dozer-dirt 0.6s ease-in-out; }\n" +
      "@keyframes kuruma-dozer-blade { 0% { transform: translate(0, 0); } 35% { transform: translate(0, 5px); }" +
      " 60%, 72% { transform: translate(8px, 5px); } 100% { transform: translate(0, 0); } }\n" +
      "@keyframes kuruma-dozer-dirt { 0%, 35% { transform: scale(1, 1); } 60%, 72% { transform: scale(1.25, 0.75); }" +
      " 100% { transform: scale(1, 1); } }\n",
    // 「ズズッ」：低い音に、にごった「ザッ」を小さく重ねる。0.5秒（追加修正1：形はそのまま、大きくした）
    //   大きくするのに合わせて、少しだけ整えた：高さ 70→58Hz を 78→64Hz に、やわらかくする高さ 450Hz を 850Hz に
    //   （スマホでも聞こえるように）。ゆれは 0.3 を 0.15 に、大きさを保つ時間を半分から 7割に
    //   （ピークだけが大きくならないように）
    //   測った結果（0.508・0.194・0.151 のとき）：ピーク 1.031、250Hz より下を削ったもの RMS 0.815。
    //   ピークが 1.1 をこえないところまで、1.065倍にした（見込み：ピーク 1.098、削ったもの RMS 0.868）
    sound: function () {
      var S = Kuruma.sound;
      if (!S) return;
      var ctx = S.beginSound(0.5, false);
      if (!ctx) return;
      var t = ctx.currentTime;
      S.rumble(ctx, 78, 64, t, 0.5, 0.541, 850, 22, 0.15, 0.7); // ズズ（低い音）
      S.noise(ctx, t + 0.08, 0.28, 0.207, 600);                  // ザッ（にごった音を小さく）
      S.noise(ctx, t + 0.3, 0.12, 0.161, 900);                   // ッ
    }
  });

  // =====================================================
  // 4. ごみしゅうしゅうしゃ（garbage、横 300）
  //    右に緑の運転席、まん中に大きな箱（白い縦の帯3本）、うしろに丸みのあるふた
  //    仕事：ふたが、右上のちょうつがい (65, 100) を中心に 20度 開いて（下のはしが左うしろへ上がる）、閉じる
  //    口に歯のような形は描かない（中は暗い緑の丸い穴だけ）。開いたとき、ふたの左下は x 8 くらい（枠の中）
  // =====================================================
  add({
    id: "garbage",
    name: "ごみしゅうしゅうしゃ",
    color: "green",
    width: 300,
    tip: { x: 150, y: 73 },
    workTime: 500,
    draw: function () {
      return shadow(162, 132) +
        chassis(40, 287) +
        part("box",
          // うしろの口のまわりと、中の暗い穴（ふたを閉じているときは、ふたのうしろにかくれる）
          '<path d="M 40 106 Q 40 98 48 98 L 72 98 L 72 180 L 48 180 Q 40 180 40 172 Z" fill="#3f9a44"/>' +
          '<path d="M 47 112 Q 47 105 54 105 L 66 105 L 66 170 L 54 170 Q 47 170 47 163 Z" fill="#2f6f34" stroke-width="2"/>' +
          // 大きな箱
          '<rect x="65" y="75" width="150" height="105" rx="12" fill="#5cb85c" stroke="none"/>' +
          '<rect x="72" y="80" width="136" height="6" rx="3" fill="#82cf7c" stroke="none"/>' +
          '<rect x="72" y="168" width="136" height="7" rx="3" fill="#3f9a44" stroke="none"/>' +
          '<rect x="65" y="75" width="150" height="105" rx="12" fill="none"/>' +
          // 白い縦の帯3本
          '<g fill="#ffffff" stroke-width="2">' +
            '<rect x="92" y="90" width="16" height="72" rx="4"/>' +
            '<rect x="132" y="90" width="16" height="72" rx="4"/>' +
            '<rect x="172" y="90" width="16" height="72" rx="4"/>' +
          '</g>') +
        // ふた（上が丸い、やさしい形）。ちょうつがい (65, 100) が (0, 0)
        part("lid",
          '<g transform="translate(65 100)"><g class="lid-open">' +
            '<path d="M 2 -3 L -14 -3 Q -34 -3 -34 18 L -34 70 Q -34 76 -28 76 L 2 76 Z" fill="#4aa64f"/>' +
            '<path d="M -27 20 Q -27 5 -14 4" fill="none" stroke="#82cf7c" stroke-width="4"/>' +
            '<rect x="-27" y="56" width="18" height="7" rx="3.5" fill="#3f9a44" stroke-width="2"/>' +
            '<circle r="4" fill="#c8ccd0" stroke-width="2"/>' +
          '</g></g>') +
        cab(215, 290, 95, 195, GREEN) +
        lights(285, 161, 34, 170) +
        tire(90) + tire(165) + tire(255);
    },
    css:
      ".kc-garbage.kw-on .lid-open { animation: kuruma-garbage-lid 0.5s ease-in-out; }\n" +
      "@keyframes kuruma-garbage-lid { 0% { transform: rotate(0deg); } 30%, 40% { transform: rotate(20deg); }" +
      " 65%, 100% { transform: rotate(0deg); } }\n",
    // 「ガガー」：機械がかみ合って回る音（追加修正1）。0.65秒
    //   ブーッとした音（sawtooth 125→105Hz）を、1秒に26回すばやくゆらし、950Hz でやわらかくする。
    //   その上に、にごり（650Hz のあたり）を小さく重ねる
    //   測った結果（0.48・0.12 のとき）：ピーク 0.987、250Hz より下を削ったもの RMS 0.900。
    //   1.06倍にした（見込み：ピーク 1.046、削ったもの RMS 0.954）
    sound: function () {
      var S = Kuruma.sound;
      if (!S) return;
      var ctx = S.beginSound(0.65, false);
      if (!ctx) return;
      var t = ctx.currentTime;
      S.rumble(ctx, 125, 105, t, 0.65, 0.509, 950, 26, 0.25, 0.7); // ガガガ（すばやくゆれる音）
      S.noise(ctx, t, 0.6, 0.127, 650, 0.5);                        // ー（にごり）
    }
  });

  // =====================================================
  // 5. しょべるかー（shovel、横 300）追加修正1
  //    1本目（games/01-shovel）のショベルカーの絵を、形・色はそのままに、部品ごとに分けて写したもの。
  //    重なる順番（奥 → 手前）：影 → 奥のキャタピラ → 旋回台・煙突 → アーム → 運転席 → 車体 → ライト → 手前のキャタピラ
  //    仕事：アームが「すくう」（1本目の scoopArm と同じ形。ブーム 9度・スティック 11度・バケット 18度、0.5秒）
  //
  //    枠に入れるため、絵の全体を (150, 200) を中心に 0.97倍 にしている（形は1本目と同じ）。
  //      1本目の座標のままだと、ふだんの形で、スティックの上のはし（丸いところ）が y -3（線をふくめて -4.5）になり、
  //      枠の上から少し出るため。0.97倍にすると：
  //        上のはし：y = 200 - 0.97 × (200 + 3)   = 3.1（線をふくめて 1.6）
  //        下のはし：キャタピラの下 y 215 → 214.6。でこぼこの線の外がわ 220.5 → 219.9
  //        右のはし：バケットの右はし x 290（線をふくめて 291.5）→ 286（287.3）
  //        左のはし：キャタピラのでこぼこの外がわ x 4.5 → 8.9
  //    いちばん動いたとき（すくって 0.2秒、ブーム 9度・スティック 合わせて 20度・バケット 合わせて 38度）：
  //      スティックの関節 (175, 20) → (190.0, 29.8)、バケットの関節 (230, 105) → (212.6, 128.5)
  //      バケットのいちばん下は y 201（0.97倍で 201.5）、いちばん右は x 255 くらい。
  //      スティックの上のはしは、回って下がるので y 14 くらい。どれも枠の中
  //      （ふだんの形がいちばん上・いちばん右になる）
  // =====================================================
  var SHOVEL_TRACK = "M 35 165 L 106.46 165 A 25 25 0 0 1 106.46 215 L 35 215 A 25 25 0 0 1 35 165 Z";
  var SHOVEL_BUCKET = "M -8 -4 L 38 -6 Q 62 10 58 34 Q 54 60 26 64 L 2 64 Q -6 64 -6 58 Q 12 28 -8 -4 Z";
  var SHOVEL_CAB = "M 34 115 L 34 46 Q 34 28 52 28 L 104 28 Q 119 28 121 43 L 126 115 Z";

  // キャタピラの車輪（大）とローラー（小）。1本目と同じ形・色
  //   dark … 奥のキャタピラ用の、少し暗い色にするか
  function shovelWheel(cx, dark) {
    return '<g transform="translate(' + cx + ' 190)"><g class="spin">' +
      '<circle r="18" fill="' + (dark ? "#5e5e5e" : "#6e6e6e") + '" stroke="#3a2614" stroke-width="2.5"/>' +
      '<circle r="7" fill="' + (dark ? "#4a4a4a" : "#555555") + '" stroke="none"/>' +
      '<g fill="' + (dark ? "#7a7a7a" : "#8a8a8a") + '" stroke="none">' +
        '<circle cx="0" cy="-11" r="2.2"/><circle cx="9.5" cy="5.5" r="2.2"/><circle cx="-9.5" cy="5.5" r="2.2"/>' +
      '</g></g></g>';
  }
  function shovelRoller(cx) {
    return '<g transform="translate(' + cx + ' 201)"><g class="spin spin-fast">' +
      '<circle r="5.5" fill="#5e5e5e" stroke="#3a2614" stroke-width="2"/>' +
      '<circle cx="0" cy="-2.6" r="1.4" fill="#8a8a8a" stroke="none"/>' +
      '</g></g>';
  }
  // キャタピラのでこぼこ（太い点線。まわりの長さが 300 = 12 × 25 なので、流れにつなぎ目が出ない）
  function shovelTread(color) {
    return '<path class="tread" d="' + SHOVEL_TRACK + '" fill="none" stroke="' + color + '" stroke-width="11"' +
      ' stroke-dasharray="6 6" stroke-linecap="butt"/>';
  }

  add({
    id: "shovel",
    name: "しょべるかー",
    color: "yellow",
    width: 300,
    // 運転席の屋根の上（横幅の 37% くらい）。屋根 y 28 は、0.97倍で y 33.6
    tip: { x: 112, y: 34 },
    workTime: 500,
    draw: function (uid) {
      var bodyClip = uid + "shovel-body";
      var cabClip = uid + "shovel-cab";
      var bucketClip = uid + "shovel-bucket";
      return shadow(94, 86) +
        // 絵の全体を 0.97倍（中心 (150, 200)）。部品の <g data-part> は、この中に並べる（入れ子にはしない）
        '<g transform="translate(150 200) scale(0.97) translate(-150 -200)">' +
        // 奥のキャタピラ（手前より右に 22・上に 7 ずらし、少し暗く）
        part("track",
          '<g transform="translate(22 -7)">' +
            shovelTread("#2c2c2c") +
            '<path d="' + SHOVEL_TRACK + '" fill="#3a3a3a" stroke="#3a2614"/>' +
            shovelWheel(106.46, true) +
          '</g>') +
        // 旋回台（車体の下の暗い台）と、煙突（煙は出さない）
        part("base",
          '<rect x="36" y="150" width="96" height="18" rx="5" fill="#4a4a4a"/>' +
          '<rect x="20" y="92" width="9" height="24" rx="2.5" fill="#4a4a4a"/>' +
          '<rect x="18" y="88" width="13" height="7" rx="3.5" fill="#4a4a4a"/>') +
        // アーム（ブーム > スティック > バケット）。関節ごとに、関節の場所へ translate した <g> の中で回す
        part("arm",
          // ブームの付け根の関節 (120, 120)
          '<g transform="translate(120 120)"><g class="sv-boom">' +
            // 油圧シリンダー2（ブームの上がわ）
            '<line x1="26.2" y1="-91.9" x2="46.3" y2="-113.4" stroke-width="5"/>' +
            '<line x1="26.2" y1="-91.9" x2="46.3" y2="-113.4" stroke="#c8ccd0" stroke-width="2.5"/>' +
            '<line x1="9.8" y1="-74.4" x2="29.9" y2="-95.9" stroke-width="8"/>' +
            '<line x1="9.8" y1="-74.4" x2="29.9" y2="-95.9" stroke="#4a4a4a" stroke-width="5"/>' +
            // ブーム（「く」の字）と明るいところ
            '<path fill="#f7c33c" d="M 11.5 3.4 L 28 -56.2 Q 29.7 -62 34.1 -66 L 61.1 -93.4 A 9 9 0 0 0 48.9 -106.6' +
              ' L 18.5 -81.5 Q 10.3 -74.1 7.2 -63.4 L -11.5 -3.4 A 12 12 0 0 0 11.5 3.4 Z"/>' +
            '<path d="M -1.8 -14.5 L 12.4 -62 Q 14.7 -71.3 22 -77.5 L 45 -98" fill="none" stroke="#ffd96b" stroke-width="4"/>' +
            '<circle cx="9.8" cy="-74.4" r="3.5" fill="#ffd96b" stroke-width="2"/>' +
            // 油圧シリンダー1（ブームの下がわ）
            '<line x1="22.6" y1="-13" x2="28" y2="-50" stroke-width="5"/>' +
            '<line x1="22.6" y1="-13" x2="28" y2="-50" stroke="#c8ccd0" stroke-width="2.5"/>' +
            '<line x1="18" y1="18" x2="23.6" y2="-20" stroke-width="8"/>' +
            '<line x1="18" y1="18" x2="23.6" y2="-20" stroke="#4a4a4a" stroke-width="5"/>' +
            '<circle cx="28" cy="-50" r="3.5" fill="#ffd96b" stroke-width="2"/>' +
            // スティックの関節（ブームの先）(55, -100)
            '<g transform="translate(55 -100)"><g class="sv-stick">' +
              '<path fill="#f7c33c" d="M -0.7 -18.6 L 61.7 80.7 A 8 8 0 0 1 48.3 89.4 L -16.7 -8.3 A 9.5 9.5 0 0 1 -0.7 -18.6 Z"/>' +
              '<path d="M 3.1 -4.4 L 50.5 69.8" fill="none" stroke="#ffd96b" stroke-width="3.5"/>' +
              // 油圧シリンダー3（スティックの外がわ）
              '<line x1="36.2" y1="33.8" x2="64.4" y2="77.4" stroke-width="5"/>' +
              '<line x1="36.2" y1="33.8" x2="64.4" y2="77.4" stroke="#c8ccd0" stroke-width="2.5"/>' +
              '<line x1="15.5" y1="1.9" x2="40" y2="39.7" stroke-width="8"/>' +
              '<line x1="15.5" y1="1.9" x2="40" y2="39.7" stroke="#4a4a4a" stroke-width="5"/>' +
              '<circle cx="15.5" cy="1.9" r="3.5" fill="#ffd96b" stroke-width="2"/>' +
              // バケットの関節（スティックの先）(55, 85)
              '<g transform="translate(55 85)"><g class="sv-bucket">' +
                '<rect x="-4" y="-12" width="32" height="10" rx="5" fill="#f7c33c"/>' +
                '<circle cx="22" cy="-7" r="3" fill="#ffd96b" stroke-width="2"/>' +
                // バケット：口は左向き。歯は付けず、丸みのある1枚の刃先。切りぬきの型は、この部品の中に置く
                '<clipPath id="' + bucketClip + '"><path d="' + SHOVEL_BUCKET + '"/></clipPath>' +
                '<path fill="#f7c33c" d="' + SHOVEL_BUCKET + '"/>' +
                '<g clip-path="url(#' + bucketClip + ')" stroke="none">' +
                  '<ellipse cx="30" cy="66" rx="42" ry="12" fill="#e0a52a"/>' +
                  '<path d="M -6 58 Q 12 28 -8 -4" fill="none" stroke="#e0a52a" stroke-width="10"/>' +
                  '<path d="M 40 -2 Q 58 12 55 32" fill="none" stroke="#ffd96b" stroke-width="4"/>' +
                '</g>' +
                '<path fill="none" d="' + SHOVEL_BUCKET + '"/>' +
                '<circle r="5" fill="#ffd96b" stroke-width="2.5"/>' +
                '<circle r="1.6" fill="' + LINE + '" stroke="none"/>' +
              '</g></g>' +
              // スティックの関節のピン
              '<circle r="6" fill="#ffd96b" stroke-width="2.5"/>' +
              '<circle r="2" fill="' + LINE + '" stroke="none"/>' +
            '</g></g>' +
            // ブームの付け根のピン
            '<circle r="5" fill="#ffd96b" stroke-width="2.5"/>' +
            '<circle r="1.6" fill="' + LINE + '" stroke="none"/>' +
          '</g></g>') +
        // 運転席（横 34〜126、縦 28〜115）。窓2枚、中の人は描かない
        part("cab",
          '<clipPath id="' + cabClip + '"><path d="' + SHOVEL_CAB + '"/></clipPath>' +
          '<path fill="#f7c33c" d="' + SHOVEL_CAB + '"/>' +
          '<g clip-path="url(#' + cabClip + ')" stroke="none">' +
            '<rect x="30" y="22" width="100" height="12" fill="#ffd96b"/>' +
          '</g>' +
          '<path fill="none" d="' + SHOVEL_CAB + '"/>' +
          '<path d="M 101 30 L 101 112" fill="none" stroke-width="1.5"/>' +
          '<rect x="41" y="37" width="53" height="43" rx="7" fill="#bfe4f5" stroke-width="2.5"/>' +
          '<path d="M 104 37 L 114 37 Q 118 37 118.5 41 L 121 76 Q 121.3 80 117 80 L 104 80 Z" fill="#bfe4f5" stroke-width="2.5"/>' +
          '<g stroke="#ffffff" stroke-width="4" opacity="0.7" fill="none">' +
            '<path d="M 50 74 L 65 44"/><path d="M 61 74 L 76 44"/><path d="M 108 72 L 114 46"/>' +
          '</g>' +
          '<path d="M 39 86 L 39 110" fill="none" stroke-width="1.5"/>' +
          '<rect x="84" y="90" width="12" height="4" rx="2" fill="' + LINE + '" stroke="none"/>') +
        // 車体（下の箱。縦 112〜160）と、うしろの通気口
        part("body",
          '<clipPath id="' + bodyClip + '"><rect x="15" y="112" width="130" height="48" rx="14"/></clipPath>' +
          '<rect x="15" y="112" width="130" height="48" rx="14" fill="#f7c33c" stroke="none"/>' +
          '<g clip-path="url(#' + bodyClip + ')" stroke="none">' +
            '<rect x="15" y="112" width="130" height="7" fill="#ffd96b"/>' +
            '<rect x="15" y="151" width="130" height="9" fill="#e0a52a"/>' +
          '</g>' +
          '<rect x="15" y="112" width="130" height="48" rx="14" fill="none"/>' +
          '<path d="M 121 115 L 121 157" fill="none" stroke-width="1.5"/>' +
          '<g stroke-width="3.5" fill="none">' +
            '<path d="M 24 125 L 38 125"/><path d="M 24 132 L 38 132"/><path d="M 24 139 L 38 139"/>' +
          '</g>') +
        // 前のライト2つ
        part("light",
          '<circle cx="128" cy="140" r="5" fill="#fff3c4" stroke-width="2"/>' +
          '<circle cx="139" cy="140" r="5" fill="#fff3c4" stroke-width="2"/>') +
        // 手前のキャタピラ（車輪・ローラー・カバーもこの中）
        part("track",
          shovelTread("#333333") +
          '<path d="' + SHOVEL_TRACK + '" fill="#454545" stroke="#3a2614"/>' +
          shovelWheel(35, false) + shovelWheel(106.46, false) +
          shovelRoller(58) + shovelRoller(71) + shovelRoller(84) +
          '<rect x="46" y="178" width="50" height="10" rx="5" fill="#f7c33c" stroke-width="2.5"/>') +
        '</g>';
    },
    // 1本目の「ガシャン」と同じ動き（0.5秒。40% = 0.2秒で下がりきる。角度は入れ子なので足し算になる）
    css:
      ".kuruma-car .sv-boom, .kuruma-car .sv-stick, .kuruma-car .sv-bucket { transform-origin: 0 0; }\n" +
      ".kc-shovel.kw-on .sv-boom { animation: kuruma-shovel-boom 0.5s ease-in-out; }\n" +
      ".kc-shovel.kw-on .sv-stick { animation: kuruma-shovel-stick 0.5s ease-in-out; }\n" +
      ".kc-shovel.kw-on .sv-bucket { animation: kuruma-shovel-bucket 0.5s ease-in-out; }\n" +
      "@keyframes kuruma-shovel-boom { 0% { transform: rotate(0deg); } 40% { transform: rotate(9deg); } 100% { transform: rotate(0deg); } }\n" +
      "@keyframes kuruma-shovel-stick { 0% { transform: rotate(0deg); } 40% { transform: rotate(11deg); } 100% { transform: rotate(0deg); } }\n" +
      "@keyframes kuruma-shovel-bucket { 0% { transform: rotate(0deg); } 40%, 55% { transform: rotate(18deg); }" +
      " 100% { transform: rotate(0deg); } }\n",
    // 「ブロロッ・ガシャン」：1本目のさわったときの音（候補A）と同じ形（追加修正1）。0.8秒まで
    //   1本目：ブロロッ（rumble 80→110Hz、0.7秒、1秒に16回ゆれる）＋ 0.2秒あとに「ガシャン」。
    //   ここでは、大きさを「ブーーン」に合わせるため、次のように整えた。
    //   ・ブロロッ：大きさ 0.36 → 0.44。ゆれの深さ 0.3 → 0.15、大きさを保つ時間を半分から 7割に（平均の大きさを上げるため）
    //   ・ガシャン：ブロロッのゆれが いちばん小さくなる時刻（0.234秒。1秒に16回のゆれの谷）に合わせて鳴らし、
    //     大きさを 1本目の半分くらいにした（重なったところのピークが大きくならないように）
    //   測った結果（下の値の 1/1.025 のとき）：ピーク 1.070、250Hz より下を削ったもの RMS 0.813。
    //   ピークが 1.1 をこえないところまで、1.025倍にした（見込み：ピーク 1.097、削ったもの RMS 0.833）
    sound: function () {
      var S = Kuruma.sound;
      if (!S) return;
      var ctx = S.beginSound(0.8, false);
      if (!ctx) return;
      var t = ctx.currentTime;
      S.rumble(ctx, 80, 110, t, 0.7, 0.451, 700, 16, 0.15, 0.7);  // ブロロッ（エンジン）
      var g = t + 0.234;                                           // ここから「ガシャン」
      S.tone(ctx, "sawtooth", 110, 75, g, 0.1, 0.102, 500);        // ガ（低い「ゴッ」）
      S.noise(ctx, g, 0.07, 0.184, 900);                           // ガ（にごった「ザッ」）
      S.noise(ctx, g + 0.05, 0.07, 0.113, 2800);                   // シャ
      S.noise(ctx, g + 0.10, 0.07, 0.092, 3200);                   // シャ
      S.noise(ctx, g + 0.15, 0.08, 0.072, 3000);                   // シャ
      S.tone(ctx, "sine", 390, 380, g + 0.19, 0.35, 0.0205, 0, 0); // ン（とても小さい、まるい響き）。0.774秒で終わる
    }
  });

  // =====================================================
  // 6. しょうぼうしゃ（fire、横 310）
  //    右に赤い運転席、左に赤い箱の車体（とびらの線、銀色のまいたホース）。屋根に たたんだはしご。
  //    運転席の上に赤いランプ。火・煙・水は描かない
  //    仕事（追加修正1）：はしごが、うしろのはしの支点 (40, 85) を中心に、前（右）が 18度 上がり、
  //          上がったあと、のびる段が前（右上）へ 25px のびて、ちぢんで、下がって戻る（0.7秒）。
  //          同時にランプが1回光る。
  //    いちばん動いたとき（18度・25px）の計算：はしごの中の座標 (x, y) は、
  //      絵の座標 (40 + x·cos18° + y·sin18°, 85 − x·sin18° + y·cos18°) になる（cos18° = 0.951、sin18° = 0.309）
  //      ・のびる段の右上の角 (200, -15) → (225.6, 8.9)。いちばん上。線をふくめて y 7.6（枠の上 y 5 より下）
  //      ・のびる段の右下の角 (200, 5)   → (231.7, 28.0)。いちばん右。線をふくめて x 233（枠の右 x 305 より左）
  //      ・うしろのはしの左上 (-5, -15)  → (30.6, 72.3)。いちばん左
  //      はしごは、運転席の上のランプ (262, 82) より左・上を通るので、ランプはかくれない
  // =====================================================
  // はしごの1段ぶん（うしろのはしの支点が (0, 0)。右へのびる）。x0 … 左はし、len … 長さ
  function ladderSection(x0, len, railColor) {
    var rungs = "";
    for (var x = x0 + 10; x < x0 + len - 4; x += 23) {
      rungs += "M " + x + " -9 L " + x + " -1 ";
    }
    return '<path d="' + rungs + '" fill="none" stroke="#9aa1a8" stroke-width="3"/>' +   // たての段
      '<rect x="' + x0 + '" y="-15" width="' + len + '" height="6" rx="3" fill="' + railColor + '" stroke-width="2.5"/>' + // 上の棒
      '<rect x="' + x0 + '" y="-1" width="' + len + '" height="6" rx="3" fill="' + railColor + '" stroke-width="2.5"/>';   // 下の棒
  }
  add({
    id: "fire",
    name: "しょうぼうしゃ",
    color: "red",
    width: 310,
    tip: { x: 150, y: 68 },
    workTime: 700,
    lamp: true,
    draw: function () {
      return shadow(158, 140) +
        part("body",
          // はしごをのせる台：うしろは支点の台（はば 12）、前は はしごが下りたときに のる台。
          // 上のはしは、はしごのうしろにかくれる
          '<rect x="34" y="86" width="12" height="22" rx="2" fill="#9aa1a8"/>' +
          '<rect x="186" y="86" width="8" height="22" rx="2" fill="#9aa1a8"/>' +
          // 箱の車体
          '<rect x="15" y="105" width="214" height="85" rx="10" fill="#e5483c" stroke="none"/>' +
          '<rect x="21" y="110" width="202" height="6" rx="3" fill="#f2705f" stroke="none"/>' +
          '<rect x="21" y="178" width="202" height="7" rx="3" fill="#c4352b" stroke="none"/>' +
          '<rect x="15" y="105" width="214" height="85" rx="10" fill="none"/>' +
          // とびらの線と、道具入れのしま
          '<path d="M 70 112 L 70 182 M 150 112 L 150 182" fill="none" stroke-width="2"/>' +
          '<path d="M 162 126 L 214 126 M 162 138 L 214 138 M 162 150 L 214 150 M 162 162 L 214 162" fill="none" stroke="#c4352b" stroke-width="3"/>' +
          // まいたホース（銀色の丸い輪。水は出さない）
          '<circle cx="110" cy="146" r="20" fill="#d9dde2" stroke-width="2.5"/>' +
          '<circle cx="110" cy="146" r="11" fill="#9aa1a8" stroke-width="2"/>' +
          '<circle cx="110" cy="146" r="4" fill="#d9dde2" stroke="none"/>' +
          '<rect x="296" y="174" width="12" height="12" rx="4" fill="#c8ccd0"/>') +
        // はしご：うしろのはしの支点 (40, 85) を (0, 0) にして回す。
        // ふだんの場所は、前と同じ x 35〜215。中の .extend（下にかさなった段。x 35〜175）が、前（右）へのびる
        part("ladder",
          '<g transform="translate(40 85)"><g class="ladder-rot">' +
            '<g class="extend">' + ladderSection(35, 140, "#c3c8ce") + '</g>' +
            ladderSection(-5, 180, "#d9dde2") +
            '<circle r="5" fill="#c8ccd0" stroke-width="2.5"/>' +     // 支点のピン
          '</g></g>') +
        cab(225, 300, 90, 195, RED) +
        glowPart(262, 82) +
        lampPart(262, 82, 10, 10) +
        lights(295, 160, 10, 168) +
        tire(60, 23) + tire(160, 23) + tire(260, 23);
    },
    css:
      ".kuruma-car .ladder-rot, .kuruma-car .extend { transform-origin: 0 0; }\n" +
      ".kc-fire.kw-on .ladder-rot { animation: kuruma-fire-ladder 0.7s ease-in-out; }\n" +
      ".kc-fire.kw-on .extend { animation: kuruma-fire-extend 0.7s ease-in-out; }\n" +
      /* 前が上がってから のびて、ちぢめてから下がる（-18deg = 前が上がる向き） */
      "@keyframes kuruma-fire-ladder { 0% { transform: rotate(0deg); } 30%, 82% { transform: rotate(-18deg); }" +
      " 100% { transform: rotate(0deg); } }\n" +
      "@keyframes kuruma-fire-extend { 0%, 30% { transform: translateX(0); } 50%, 62% { transform: translateX(25px); }" +
      " 82%, 100% { transform: translateX(0); } }\n",
    // 「ウー・カンカン」（追加修正1）。1.4秒
    //   サイレン「ウー」：triangle 400 → 800 → 400Hz、0.9秒（ゆっくり鳴り始める 0.15秒）。2000Hz でやわらかく
    //   鐘「カン カン」：0.75秒と 1.0秒に。sine 1180Hz に、小さな 1770Hz を重ねた、すぐに小さくなる音（0.4秒）
    //   測った結果（0.18・0.127・0.032 のとき）：ピーク 0.317、250Hz より下を削ったもの RMS 0.800。
    //   1.19倍にした（見込み：ピーク 0.377、削ったもの RMS 0.952）
    sound: function () {
      var S = Kuruma.sound;
      if (!S) return;
      var ctx = S.beginSound(1.4, false);
      if (!ctx) return;
      var t = ctx.currentTime;
      S.glide(ctx, "triangle", [400, 800, 400], t, 0.9, 0.214, 2000, 0.15, 0.67);   // ウー
      var bells = [0.75, 1.0];
      for (var i = 0; i < bells.length; i++) {
        S.tone(ctx, "sine", 1180, 1170, t + bells[i], 0.4, 0.151, 0, 0);            // カン
        S.tone(ctx, "sine", 1770, 1760, t + bells[i], 0.3, 0.038, 0, 0);            // カン（鐘らしい響き）
      }
    }
  });

  // =====================================================
  // 7. きゅうきゅうしゃ（ambulance、横 280）
  //    まるみのある白い箱のくるま（運転席と車体がひと続きなので cab は作らず、body と window）。
  //    横に赤いライン、横の面に青い星の印（白地に赤い十字は描かない）。屋根に赤いランプを前とうしろに2つ
  //    仕事：ランプが1回光る（ほかは動かない）
  //    追加修正1：
  //      ・ハートを外して、青い星の印にした（はばのある棒3本を 60度ずつ回して重ねた6本の腕の星に、白い つえを1本。
  //        へびなどの細かい絵は描かない。形を簡単にした、このゲームだけの印）。中心 (70, 114)、腕の先まで 22。
  //        x 48〜92、y 92〜136（線をふくめても、まどの x 100 と、赤いラインの y 146 にかからない）
  //      ・うしろのランプ（中心 (60, 72)）を、横長の楕円（横の半径 17、縦の半径 7.5）にした。
  //        光の輪も楕円（外がわ 横 38・縦 24）で、x 22〜98、y 48〜96（枠の中）
  // =====================================================
  // 青い星の印（mark）。中心 (cx, cy)。ふちどりは、棒3本の外がわだけに見えるように、
  // こげ茶の太い棒を先に描いてから、青い棒を上に重ねる（棒の重なったところに線が出ない）
  function starMark(cx, cy) {
    var bars = function (fill, sw) {
      var s = "";
      for (var a = 0; a < 180; a += 60) {
        s += '<rect x="-6.5" y="-22" width="13" height="44" rx="4" transform="rotate(' + a + ')" fill="' + fill + '"' +
          (sw ? ' stroke="' + LINE + '" stroke-width="' + sw + '"' : ' stroke="none"') + '/>';
      }
      return s;
    };
    return part("mark",
      '<g transform="translate(' + cx + ' ' + cy + ')">' +
        bars(LINE, 5) +          // ふちどり（太い線の外がわ半分が、ふちに見える）
        bars("#2f6fd0", 0) +     // 青い星
        '<rect x="-1.8" y="-15" width="3.6" height="30" rx="1.8" fill="#ffffff" stroke="none"/>' +   // 白い つえ
        '<circle cx="0" cy="-15" r="2.6" fill="#ffffff" stroke="none"/>' +                           // つえの上の丸
      '</g>');
  }
  var AMB_BODY = "M 15 185 L 15 88 Q 15 75 28 75 L 222 75 Q 238 75 244 88 L 262 128 Q 270 140 270 152 " +
    "L 270 185 Q 270 195 260 195 L 25 195 Q 15 195 15 185 Z";
  add({
    id: "ambulance",
    name: "きゅうきゅうしゃ",
    color: "white",
    width: 280,
    tip: { x: 140, y: 74 },
    workTime: 0,
    lamp: true,
    draw: function () {
      return shadow(142, 126) +
        part("body",
          '<path d="' + AMB_BODY + '" fill="#ffffff" stroke="none"/>' +
          '<rect x="20" y="178" width="245" height="10" rx="5" fill="#e3e8ee" stroke="none"/>' +   // 下（影）
          '<rect x="17" y="146" width="251" height="8" fill="#e5483c" stroke="none"/>' +           // 赤いライン
          '<path d="' + AMB_BODY + '" fill="none"/>' +
          '<path d="M 218 92 L 218 184" fill="none" stroke-width="2"/>' +                          // とびらの線
          '<rect x="202" y="160" width="12" height="4" rx="2" fill="' + LINE + '" stroke="none"/>' +
          '<rect x="262" y="176" width="13" height="12" rx="4" fill="#c8ccd0"/>') +
        // 窓：前に1枚、横に2枚（中の人は描かない）
        part("window",
          '<path d="M 224 86 Q 234 86 238 94 L 252 123 Q 254 128 249 128 L 228 128 Q 224 128 224 124 Z" fill="#bfe4f5" stroke-width="2.5"/>' +
          '<rect x="160" y="88" width="52" height="34" rx="6" fill="#bfe4f5" stroke-width="2.5"/>' +
          '<rect x="100" y="88" width="52" height="34" rx="6" fill="#bfe4f5" stroke-width="2.5"/>' +
          '<g fill="none" stroke="#ffffff" stroke-width="4" opacity="0.7">' +
            '<path d="M 108 116 L 120 94"/><path d="M 168 116 L 180 94"/><path d="M 230 120 L 236 100"/>' +
          '</g>') +
        // 青い星の印
        starMark(70, 114) +
        // ランプと光の輪は、ランプごとに1つずつ（うしろは横長の楕円、前は丸）
        glowPart(60, 72, 38, 24) + glowPart(235, 72) +
        lampPart(60, 72, 17, 7.5) + lampPart(235, 72, 9, 9) +
        lights(264, 166, 10, 158) +
        tire(70, 23) + tire(215, 23);
    },
    // 「ピーポー」：本物に近い高さと長さ（追加修正1）。1.35秒
    //   ピー：triangle 960Hz、0.62秒 → ポー：triangle 770Hz、0.62秒。2200Hz でやわらかく（高い倍音をしぼる）
    //   測った結果（0.145 のとき）：ピーク 0.253、250Hz より下を削ったもの RMS 0.841。
    //   1.13倍にした（見込み：ピーク 0.286、削ったもの RMS 0.950）
    sound: function () {
      var S = Kuruma.sound;
      if (!S) return;
      var ctx = S.beginSound(1.35, false);
      if (!ctx) return;
      var t = ctx.currentTime;
      S.tone(ctx, "triangle", 960, 960, t, 0.62, 0.164, 2200, 0.75);       // ピー
      S.tone(ctx, "triangle", 770, 770, t + 0.64, 0.62, 0.164, 2200, 0.75); // ポー
    }
  });

  // =====================================================
  // 8. クレーンしゃ（crane、横 310）
  //    右に黄色の運転席、左に灰色の台と回る台。ななめに上がった黄色の長いうで（3段。追加修正1）、
  //    うでの先から細いロープと、丸い銀色のフック（とがらせない）。
  //    回る台の上（うでの付け根の左）に、クレーンを動かす小さな運転席（booth。うすい灰色に黄色の帯、窓1つ）
  //    仕事（追加修正1）：うでが付け根 (90, 140) を中心に 10度 上がり、上がったあと、いちばん先の段が
  //          うでの向きに 25px のびて、ちぢんで、下がって戻る（0.7秒）。フックはうでの先についていき、小さくゆれる。
  //    フック（hook）は、うで（boom）の中には入れない。うでと同じ中心・同じ角度・同じのび方で位置だけ動かし、
  //    その中で逆の角度に回して、フックが傾かないようにする
  //    いちばん動いたとき（傾き 34.82 + 10 = 44.82度、のび 25）の計算：
  //      うでの中の座標 (x, y) は、絵の座標 (90 + x·cos44.82° + y·sin44.82°, 140 − x·sin44.82° + y·cos44.82°)
  //      （cos44.82° = 0.7093、sin44.82° = 0.7049）
  //      ・先の段の右上の角 (175, -6) → (209.9, 12.4)。いちばん上。線をふくめて y 10.9（枠の上 y 5 より下）
  //      ・先の段の右下の角 (175, 6)  → (218.4, 20.9)。いちばん右（線をふくめて x 220。枠の右 x 305 より左）
  //      ・滑車 (170, 0) → (210.6, 20.2)。フックはそこから下へ 70 で、y 94 くらいまで。ゆれても x 200〜224
  //    ふだんの形：滑車は (209, 57.2)、フックの下は y 131 くらい
  // =====================================================
  var CRANE_ANGLE = -34.82;   // うでの、ふだんの傾き（付け根 (90, 140) から 先の向き）
  var CRANE_TIP = 145;        // 付け根から、ふだんの滑車までの長さ（うでの向き）
  add({
    id: "crane",
    name: "くれーんしゃ",
    color: "yellow",
    width: 310,
    tip: { x: 130, y: 96 },
    workTime: 700,
    draw: function () {
      return shadow(156, 140) +
        part("body",
          // 灰色の台
          '<rect x="15" y="150" width="281" height="40" rx="8" fill="#8a8f96" stroke="none"/>' +
          '<path d="M 22 182 L 289 182" fill="none" stroke="#6e737a" stroke-width="6"/>' +
          '<rect x="15" y="150" width="281" height="40" rx="8" fill="none"/>' +
          // 回る台（動かない）
          '<rect x="40" y="125" width="80" height="30" rx="8" fill="#8a8f96"/>' +
          '<path d="M 46 147 L 114 147" fill="none" stroke="#6e737a" stroke-width="5"/>' +
          '<rect x="292" y="174" width="13" height="12" rx="4" fill="#c8ccd0"/>') +
        // クレーンを動かす運転席（回る台の上、うでの付け根の左。x 46〜84、y 96〜127）。
        // トラックの運転席（黄色）と見分けがつくように、うすい灰色に黄色の帯。窓1つ（中の人は描かない）。
        // うでは、いちばん上がっても、この運転席の右はし（x 84）より右を通る
        part("booth",
          '<path d="M 46 127 L 46 104 Q 46 96 54 96 L 76 96 Q 84 96 84 104 L 84 127 Z" fill="#dfe3e8" stroke="none"/>' +
          '<rect x="47" y="119" width="36" height="7" fill="#f7c33c" stroke="none"/>' +
          '<path d="M 46 127 L 46 104 Q 46 96 54 96 L 76 96 Q 84 96 84 104 L 84 127 Z" fill="none"/>' +
          '<rect x="52" y="101" width="26" height="14" rx="4" fill="#bfe4f5" stroke-width="2.5"/>' +
          '<path d="M 57 112 L 63 104" fill="none" stroke="#ffffff" stroke-width="3" opacity="0.7"/>') +
        // うで：付け根 (90, 140) を (0, 0) にして回す。中では、うでの向きに沿って描く。
        // 3段：付け根の太い段（-8〜82）、まん中の段（70〜128）、先の細い段（85〜150。.boom-ext で先へのびる）。
        // 先の段は、まん中の段の中に入っている形なので、いちばんうしろに描く
        part("boom",
          '<g transform="translate(90 140)"><g class="boom-rot"><g transform="rotate(' + CRANE_ANGLE + ')">' +
            '<g class="boom-ext">' +
              '<rect x="85" y="-6" width="65" height="12" rx="5" fill="#f7c33c"/>' +
              '<path d="M 90 -2 L 144 -2" fill="none" stroke="#ffd96b" stroke-width="2.5"/>' +
              // 先の滑車
              '<circle cx="' + CRANE_TIP + '" cy="0" r="7" fill="#c8ccd0" stroke-width="2.5"/>' +
              '<circle cx="' + CRANE_TIP + '" cy="0" r="2" fill="' + LINE + '" stroke="none"/>' +
            '</g>' +
            // まん中の段
            '<rect x="70" y="-8.5" width="58" height="17" rx="6" fill="#f7c33c"/>' +
            '<path d="M 76 -3.5 L 122 -3.5" fill="none" stroke="#ffd96b" stroke-width="3"/>' +
            // 付け根の太い段（手前）
            '<rect x="-8" y="-11" width="90" height="22" rx="8" fill="#f7c33c"/>' +
            '<path d="M 0 -5 L 76 -5" fill="none" stroke="#ffd96b" stroke-width="4"/>' +
            '<path d="M 0 6 L 76 6" fill="none" stroke="#e0a52a" stroke-width="4"/>' +
            // 付け根のピン
            '<circle r="7" fill="#c8ccd0" stroke-width="2.5"/>' +
          '</g></g></g>') +
        // ロープとフック：うでと同じように回して（.hook-follow）、うでの向きに同じだけのばし（.hook-ext）、
        // 滑車の場所へ移してから、向きを元に戻して（rotate と .hook-upright）、まっすぐ下へ描く
        part("hook",
          '<g transform="translate(90 140)"><g class="hook-follow"><g transform="rotate(' + CRANE_ANGLE + ')">' +
            '<g class="hook-ext"><g transform="translate(' + CRANE_TIP + ' 0) rotate(' + (-CRANE_ANGLE) + ')">' +
              '<g class="hook-upright"><g class="hook-swing">' +
                '<path d="M 0 0 L 0 40" fill="none" stroke-width="2"/>' +
                '<rect x="-7" y="38" width="14" height="10" rx="3" fill="#c8ccd0" stroke-width="2.5"/>' +
                '<path d="M 0 48 L 0 53 Q 9 53 9 61 Q 9 70 0 70 Q -8 70 -8 63" fill="none" stroke-width="8"/>' +
                '<path d="M 0 48 L 0 53 Q 9 53 9 61 Q 9 70 0 70 Q -8 70 -8 63" fill="none" stroke="#c8ccd0" stroke-width="4"/>' +
              '</g></g>' +
            '</g></g>' +
          '</g></g></g>') +
        cab(225, 300, 100, 195, YELLOW) +
        lights(295, 166, 10, 160) +
        tire(60) + tire(150) + tire(260);
    },
    css:
      ".kuruma-car .boom-rot, .kuruma-car .boom-ext, .kuruma-car .hook-follow, .kuruma-car .hook-ext," +
      " .kuruma-car .hook-upright, .kuruma-car .hook-swing { transform-origin: 0 0; }\n" +
      /* うでと、フックの位置は、同じ動き（同じ角度・同じのび・同じ時間）。フックは逆の角度で回して、まっすぐ下を向いたままにする */
      ".kc-crane.kw-on .boom-rot, .kc-crane.kw-on .hook-follow { animation: kuruma-crane-boom 0.7s ease-in-out; }\n" +
      ".kc-crane.kw-on .boom-ext, .kc-crane.kw-on .hook-ext { animation: kuruma-crane-ext 0.7s ease-in-out; }\n" +
      ".kc-crane.kw-on .hook-upright { animation: kuruma-crane-upright 0.7s ease-in-out; }\n" +
      ".kc-crane.kw-on .hook-swing { animation: kuruma-crane-swing 0.7s ease-in-out; }\n" +
      /* 上がってから のびて、ちぢめてから下がる */
      "@keyframes kuruma-crane-boom { 0% { transform: rotate(0deg); } 30%, 82% { transform: rotate(-10deg); }" +
      " 100% { transform: rotate(0deg); } }\n" +
      "@keyframes kuruma-crane-upright { 0% { transform: rotate(0deg); } 30%, 82% { transform: rotate(10deg); }" +
      " 100% { transform: rotate(0deg); } }\n" +
      "@keyframes kuruma-crane-ext { 0%, 30% { transform: translateX(0); } 50%, 62% { transform: translateX(25px); }" +
      " 82%, 100% { transform: translateX(0); } }\n" +
      "@keyframes kuruma-crane-swing { 0%, 45% { transform: rotate(0deg); } 62% { transform: rotate(5deg); }" +
      " 80% { transform: rotate(-4deg); } 100% { transform: rotate(0deg); } }\n",
    // 「ウィーン カチャ」：やわらかい上がる音（180→260Hz）と、小さな「カチャ」。0.7秒
    //   追加修正1：形はそのまま。うでの のびる動きに合わせて「ウィーン」を 0.4秒 → 0.6秒にし、大きくした
    //   （triangle 0.14 → 0.18、まるみ 0.05 → 0.065、カチャ 0.08・0.06 → 0.18・0.14）。
    //   測った結果（0.207・0.075・0.207・0.161 のとき）：ピーク 0.498、250Hz より下を削ったもの RMS 0.806。
    //   1.18倍にした（見込み：ピーク 0.588、削ったもの RMS 0.951）
    sound: function () {
      var S = Kuruma.sound;
      if (!S) return;
      var ctx = S.beginSound(0.7, false);
      if (!ctx) return;
      var t = ctx.currentTime;
      S.tone(ctx, "triangle", 180, 260, t, 0.6, 0.244, 1000, 0.7);  // ウィーン
      S.tone(ctx, "sine", 180, 260, t, 0.6, 0.089, 0, 0.7);         // ウィーン（まるみ）
      S.noise(ctx, t + 0.62, 0.05, 0.244, 1200);                    // カ
      S.noise(ctx, t + 0.65, 0.05, 0.19, 1800);                     // チャ
    }
  });

  // =====================================================
  // 9. パトカー（police、横 270）
  //    まるみのある乗用車の形。上の半分が白、下の半分（y 155 から下）が黒。窓2枚。
  //    屋根のまん中に赤いランプ（横長）。文字・紋章・マークは描かない。
  //    運転席と車体がひと続きなので cab は作らず、body と window
  //    仕事：ランプが1回光る（形は動かない。光の輪は x 103〜167、y 62〜126 で、枠の中）
  // =====================================================
  var POLICE_BODY = "M 15 182 L 15 152 Q 15 140 28 140 L 60 140 L 78 108 Q 82 100 92 100 L 180 100 " +
    "Q 190 100 196 108 L 218 140 L 238 142 Q 255 145 255 160 L 255 182 Q 255 195 242 195 L 28 195 Q 15 195 15 182 Z";
  var POLICE_LOWER = "M 15 155 L 254 155 Q 255 157 255 160 L 255 182 Q 255 195 242 195 L 28 195 Q 15 195 15 182 Z";
  add({
    id: "police",
    name: "ぱとかー",
    color: "white",
    width: 270,
    tip: { x: 110, y: 99 },
    workTime: 0,
    lamp: true,
    draw: function () {
      return shadow(138, 122) +
        part("body",
          '<path d="' + POLICE_BODY + '" fill="#ffffff" stroke="none"/>' +
          '<path d="M 22 150 L 244 150" fill="none" stroke="#e3e8ee" stroke-width="6"/>' +       // 白の下の影
          '<path d="' + POLICE_LOWER + '" fill="#3a3a3a" stroke="none"/>' +                       // 下の半分の黒
          '<path d="' + POLICE_BODY + '" fill="none"/>' +
          '<path d="M 135 140 L 135 186" fill="none" stroke="#8a8f96" stroke-width="2"/>' +       // とびらのさかい目
          '<rect x="110" y="145" width="12" height="4" rx="2" fill="' + LINE + '" stroke="none"/>' +
          '<rect x="186" y="145" width="12" height="4" rx="2" fill="' + LINE + '" stroke="none"/>' +
          '<rect x="248" y="178" width="14" height="11" rx="4" fill="#c8ccd0"/>') +
        part("window",
          '<path d="M 84 136 L 95 112 Q 97 108 102 108 L 130 108 L 130 136 Z" fill="#bfe4f5" stroke-width="2.5"/>' +
          '<path d="M 140 108 L 178 108 Q 184 108 188 113 L 206 136 L 140 136 Z" fill="#bfe4f5" stroke-width="2.5"/>' +
          '<g fill="none" stroke="#ffffff" stroke-width="4" opacity="0.7">' +
            '<path d="M 100 132 L 110 113"/><path d="M 148 132 L 158 113"/><path d="M 159 132 L 169 113"/>' +
          '</g>') +
        glowPart(135, 94) +
        lampPart(135, 94, 11, 6) +
        lights(249, 166, 10, 160) +
        tire(70, 23) + tire(205, 23);
    },
    // 「ウーウー」：本物に近い、上がって下がるサイレンを2回（追加修正1）。1.4秒
    //   ウー：triangle 450 → 850 → 450Hz、0.7秒（鳴り始め 0.08秒、7割まで同じ大きさ）を2回。1800Hz でやわらかく
    //   測った結果（0.15 のとき）：ピーク 0.264、250Hz より下を削ったもの RMS 0.835。
    //   1.14倍にした（見込み：ピーク 0.301、削ったもの RMS 0.952）
    sound: function () {
      var S = Kuruma.sound;
      if (!S) return;
      var ctx = S.beginSound(1.4, false);
      if (!ctx) return;
      var t = ctx.currentTime;
      S.glide(ctx, "triangle", [450, 850, 450], t, 0.7, 0.171, 1800, 0.08, 0.7);         // ウー
      S.glide(ctx, "triangle", [450, 850, 450], t + 0.7, 0.7, 0.171, 1800, 0.08, 0.7);   // ウー
    }
  });

  // =====================================================
  // 10. モーターグレーダー（grader、横 310）
  //    うしろ（左）に エンジンの箱と高い運転席、前（右）へ「へ」の字の はりがのびて前のタイヤにつながる。
  //    おなかの下に、ゆるく曲がった銀色の刃（ブレード）。タイヤは、うしろ2つ・前1つ
  //    仕事：ブレードが 5px 下がり、前へ 6px → もとへ と往復して「ならす」。同時に、前の土のでこぼこ（dirt）が
  //          つぶれて平らになり（縦 0.4倍）、元に戻る
  //    いちばん動いたとき：ブレードの下のはし y 211（線をふくめて 212.5。地面 215 より上）、
  //      右のはし x 226（線をふくめて 228）。でこぼこは x 233 から右なので、重ならない。どれも枠の中
  // =====================================================
  var GRADER_BLADE = "M -31 -10 Q -31 -17 -24 -16 Q 4 -12 23 6 Q 31 13 27 18 Q 23 20 19 17 Q 0 4 -26 0 Q -31 -1 -31 -10 Z";
  var GRADER_FRAME = "M 148 118 Q 200 104 232 102 Q 262 104 272 150";
  var GRADER_BODY = "M 25 120 L 100 120 L 100 125 L 152 125 Q 160 125 160 133 L 160 167 Q 160 175 152 175 L 25 175 " +
    "Q 15 175 15 165 L 15 130 Q 15 120 25 120 Z";
  add({
    id: "grader",
    name: "もーたーぐれーだー",
    color: "yellow",
    width: 310,
    tip: { x: 115, y: 42 },   // 運転席の屋根の上（横幅の 37%）
    workTime: 700,
    draw: function () {
      return shadow(160, 142) +
        // 土のでこぼこ（くるまの本体ではないので、専用の部品 dirt）。下のはしのまん中 (241, 215) が (0, 0)
        part("dirt",
          '<g transform="translate(241 215)"><g class="dirt-squash">' +
            '<path d="M -8 0 Q -8 -7 -3 -8 Q 1 -8 2 0 Z" fill="#a9744a" stroke-width="2.5"/>' +
            '<path d="M 1 0 Q 2 -6 6 -7 Q 8 -7 8 0 Z" fill="#a9744a" stroke-width="2.5"/>' +
          '</g></g>') +
        // ブレードと、それをつるす支え。中心 (192, 187) が (0, 0)。支えの上のはしは、はり（frame）のうしろにかくれる
        part("blade",
          '<g transform="translate(192 187)"><g class="blade-push">' +
            '<path d="M 10 -80 L 0 -3" fill="none" stroke-width="13"/>' +
            '<path d="M 10 -80 L 0 -3" fill="none" stroke="#e0a52a" stroke-width="7"/>' +
            '<path d="' + GRADER_BLADE + '" fill="#c8ccd0" stroke="none"/>' +
            '<path d="M 17 12 Q 0 0 -23 -4" fill="none" stroke="#9aa1a8" stroke-width="3.5"/>' +      // 影
            '<path d="M -22 -11 Q 2 -7 17 6" fill="none" stroke="#eef1f4" stroke-width="3"/>' +      // 明るいところ
            '<path d="' + GRADER_BLADE + '" fill="none"/>' +
          '</g></g>') +
        // 前へのびる「へ」の字のはり。支えの付け根（留め具）と、前のタイヤの上の台もここ
        part("frame",
          '<path d="' + GRADER_FRAME + '" fill="none" stroke-width="21"/>' +
          '<path d="' + GRADER_FRAME + '" fill="none" stroke="#f7c33c" stroke-width="15"/>' +
          '<path d="M 152 113 Q 200 100 232 98 Q 258 100 267 146" fill="none" stroke="#ffd96b" stroke-width="3.5"/>' +
          '<path d="M 152 122 Q 200 109 232 106 Q 262 108 277 150" fill="none" stroke="#e0a52a" stroke-width="3.5"/>' +
          '<rect x="195" y="98" width="18" height="17" rx="4" fill="#e0a52a"/>' +
          '<rect x="256" y="148" width="32" height="26" rx="7" fill="#f7c33c"/>' +
          '<rect x="261" y="151" width="22" height="4" rx="2" fill="#ffd96b" stroke="none"/>') +
        // エンジンの箱と、運転席の下の台（ひと続きの形）。うしろに短い煙突（煙は出さない）
        part("body",
          '<rect x="25" y="100" width="9" height="26" rx="2.5" fill="#4a4a4a"/>' +
          '<rect x="23" y="96" width="13" height="7" rx="3.5" fill="#4a4a4a"/>' +
          '<path d="' + GRADER_BODY + '" fill="#f7c33c" stroke="none"/>' +
          '<rect x="21" y="124" width="68" height="5" rx="2.5" fill="#ffd96b" stroke="none"/>' +
          '<rect x="105" y="129" width="46" height="5" rx="2.5" fill="#ffd96b" stroke="none"/>' +
          '<rect x="21" y="166" width="134" height="6" rx="3" fill="#e0a52a" stroke="none"/>' +
          '<path d="' + GRADER_BODY + '" fill="none"/>' +
          '<g fill="none" stroke-width="3">' +
            '<path d="M 26 138 L 46 138"/><path d="M 26 146 L 46 146"/><path d="M 26 154 L 46 154"/>' +
          '</g>') +
        // 高い運転席（窓2枚、屋根は少し はみ出す。中の人は描かない）
        part("cab",
          '<path d="M 82 125 L 82 60 Q 82 52 90 52 L 140 52 Q 148 52 148 60 L 148 125 Z" fill="#f7c33c" stroke="none"/>' +
          '<rect x="84" y="116" width="62" height="7" rx="3" fill="#e0a52a" stroke="none"/>' +
          '<path d="M 82 125 L 82 60 Q 82 52 90 52 L 140 52 Q 148 52 148 60 L 148 125 Z" fill="none"/>' +
          '<rect x="89" y="62" width="25" height="50" rx="5" fill="#bfe4f5" stroke-width="2.5"/>' +
          '<rect x="118" y="62" width="24" height="50" rx="5" fill="#bfe4f5" stroke-width="2.5"/>' +
          '<g fill="none" stroke="#ffffff" stroke-width="4" opacity="0.7">' +
            '<path d="M 94 104 L 102 72"/><path d="M 123 104 L 131 72"/>' +
          '</g>' +
          '<rect x="76" y="44" width="78" height="13" rx="6" fill="#f7c33c"/>' +
          '<path d="M 83 49 L 147 49" fill="none" stroke="#ffd96b" stroke-width="3"/>') +
        lights(279, 160, 17, 150) +
        tire(60) + tire(115) + tire(272);
    },
    css:
      ".kc-grader.kw-on .blade-push { animation: kuruma-grader-blade 0.7s ease-in-out; }\n" +
      ".kc-grader.kw-on .dirt-squash { animation: kuruma-grader-dirt 0.7s ease-in-out; }\n" +
      "@keyframes kuruma-grader-blade { 0% { transform: translate(0, 0); } 20% { transform: translate(0, 5px); }" +
      " 45% { transform: translate(6px, 5px); } 70% { transform: translate(0, 5px); } 100% { transform: translate(0, 0); } }\n" +
      "@keyframes kuruma-grader-dirt { 0%, 20% { transform: scale(1, 1); } 45%, 70% { transform: scale(1, 0.4); }" +
      " 100% { transform: scale(1, 1); } }\n",
    // 「ザザーッ」：低い機械の音（rumble 85Hz）に、土をけずる にごった音を4つ重ねて、
    //   ゆっくり大きく → 小さく の1本の「ザーッ」にする（短い つぶの音は入れない）。0.7秒
    //   大きさは目安の値（聞きくらべのページで測って、合わせる）
    sound: function () {
      var S = Kuruma.sound;
      if (!S) return;
      var ctx = S.beginSound(0.7, false);
      if (!ctx) return;
      var t = ctx.currentTime;
      S.rumble(ctx, 85, 80, t, 0.7, 0.45, 900, 5, 0.15, 0.7);   // 低い機械の音
      S.noise(ctx, t, 0.3, 0.1, 700, 0.6);                      // ザ（小さめ）
      S.noise(ctx, t + 0.12, 0.3, 0.2, 1000, 0.6);              // ザー（いちばん大きい）
      S.noise(ctx, t + 0.25, 0.3, 0.15, 1300, 0.6);             // ザー（中くらい）
      S.noise(ctx, t + 0.4, 0.3, 0.1, 1000, 0.6);               // ッ（小さめ。0.7秒で鳴り終わる）
    }
  });

  // =====================================================
  // 11. タンクローリー（tanker、横 310）
  //    右に水色の運転席、左の台の上に、横長の円筒のタンク（両はしが半円）。タンクの上に小さなふた、
  //    横にまるい「のぞきまど」（中に水色の水）。会社のマーク・文字・危ないものの札は描かない
  //    仕事：のぞきまどの中の水の波が、左へ 8px → 右へ 8px → もと とゆれる（のぞきまどの形の中だけ）。
  //          同時に、タンクと のぞきまどが 2px 上がって下がるを2回（「ちゃぷん」）
  //    いちばん動いたとき：タンクの上のはし y 80（線をふくめて 78.5）、ふた y 72（線をふくめて 70.5）。枠の中
  // =====================================================
  add({
    id: "tanker",
    name: "たんくろーりー",
    color: "silver",
    width: 310,
    tip: { x: 116, y: 70 },   // ふたの上（横幅の 37%）
    workTime: 700,
    draw: function (uid) {
      var clip = uid + "porthole";
      return shadow(155, 140) +
        chassis(15, 297) +
        part("tank",
          '<g class="tank-bob">' +
            // ふた（下はタンクにかくれる）と、タンクを台にのせる あて木2つ
            '<rect x="100" y="74" width="32" height="10" rx="4" fill="#c8ccd0"/>' +
            '<rect x="50" y="154" width="36" height="16" rx="4" fill="#8a8f96"/>' +
            '<rect x="152" y="154" width="36" height="16" rx="4" fill="#8a8f96"/>' +
            // タンク：両はしが半円のカプセル。明るいところ・影・まわりの帯2本
            '<rect x="18" y="82" width="202" height="80" rx="40" fill="#d9dde2" stroke="none"/>' +
            '<rect x="50" y="88" width="140" height="8" rx="4" fill="#eef1f4" stroke="none"/>' +
            '<rect x="50" y="146" width="140" height="8" rx="4" fill="#b3bac2" stroke="none"/>' +
            '<rect x="76" y="82" width="8" height="80" fill="#b3bac2" stroke-width="2"/>' +
            '<rect x="156" y="82" width="8" height="80" fill="#b3bac2" stroke-width="2"/>' +
            '<rect x="18" y="82" width="202" height="80" rx="40" fill="none"/>' +
          '</g>') +
        // のぞきまど：中心 (120, 122)。水の波は、のぞきまどの形の切りぬきの中だけで動く
        part("porthole",
          '<g class="tank-bob"><g transform="translate(120 122)">' +
            '<circle r="18" fill="#ffffff"/>' +
            '<circle r="13" fill="#eaf6fa" stroke-width="2"/>' +
            '<clipPath id="' + clip + '"><circle r="12"/></clipPath>' +
            '<g clip-path="url(#' + clip + ')" stroke="none"><g class="tank-wave">' +
              '<path d="M -40 2 Q -30 -4 -20 2 T 0 2 T 20 2 T 40 2 L 40 20 L -40 20 Z" fill="#a9dff0"/>' +
            '</g></g>' +
            '<circle r="13" fill="none" stroke-width="2"/>' +
            '<path d="M -8 -7 Q -5 -10 0 -10" fill="none" stroke="#ffffff" stroke-width="2.5" opacity="0.8"/>' +
          '</g></g>') +
        cab(225, 300, 95, 195, SKY) +
        lights(295, 161, 20, 170) +
        tire(60) + tire(140) + tire(250);
    },
    css:
      ".kuruma-car .tank-bob, .kuruma-car .tank-wave { transform-origin: 0 0; }\n" +
      ".kc-tanker.kw-on .tank-bob { animation: kuruma-tanker-bob 0.7s ease-in-out; }\n" +
      ".kc-tanker.kw-on .tank-wave { animation: kuruma-tanker-wave 0.7s ease-in-out; }\n" +
      "@keyframes kuruma-tanker-bob { 0%, 50%, 100% { transform: translateY(0); } 25%, 75% { transform: translateY(-2px); } }\n" +
      "@keyframes kuruma-tanker-wave { 0%, 100% { transform: translateX(0); } 30% { transform: translateX(-8px); }" +
      " 70% { transform: translateX(8px); } }\n",
    // 「ちゃぷ ちゃぷん」：トラックの低い音（sawtooth 95Hz）の上に、水の「ぽこっ」を3つ（3つ目は少し長く）。0.7秒
    //   大きさは目安の値（聞きくらべのページで測って、合わせる）
    sound: function () {
      var S = Kuruma.sound;
      if (!S) return;
      var ctx = S.beginSound(0.7, false);
      if (!ctx) return;
      var t = ctx.currentTime;
      //   測った結果（聞きくらべ）：ピーク 1.274、削ったもの RMS 1.155 → 全体を 0.82倍にした
      S.tone(ctx, "sawtooth", 95, 90, t, 0.7, 0.36, 800, 0.7);   // トラックの低い音
      S.tone(ctx, "sine", 300, 650, t, 0.08, 0.164);             // ぽこっ
      S.tone(ctx, "sine", 300, 650, t + 0.18, 0.08, 0.164);      // ぽこっ
      S.tone(ctx, "sine", 300, 650, t + 0.38, 0.14, 0.18);       // ぽこーん（少し長く）
    }
  });

  // =====================================================
  // 12. トラクター（tractor、横 270）
  //    大きなうしろのタイヤ（外がわの半径 54）と、小さな前のタイヤ（26）。うしろのタイヤの上に
  //    窓の大きな運転席、前に長いボンネット。うしろ（左）に、土をたがやす小さな道具（ロータリー）
  //    緑1色（ホイールは灰。黄色は使わない）
  //    仕事：ロータリーが 5px 下がり、つめ車が 1回転して、上がって戻る
  //    いちばん動いたとき：つめ車の下のはし（線をふくめて）y 213、左のはし x 11、カバーの左のはし x 8（線をふくめて 6.5）。
  //      つめ車は回るだけなので、半径 12（線をふくめて）の円の外に出ない。枠の中
  // =====================================================
  // トラクターのタイヤ。中心 (cx, cy)、外がわの半径 r（でこぼこの輪をふくむ）
  //   lugW … でこぼこの輪の太さ、lugs … でこぼこの数、rimR … ホイールの半径
  //   黒い丸は 半径 r − lugW/2。でこぼこは、その上に重ねた太い点線の輪（輪にはふちどりを付けない）
  function tractorTire(cx, cy, r, lugW, lugs, rimR) {
    var base = r - lugW / 2;
    var dash = (2 * Math.PI * base / (lugs * 2)).toFixed(3);   // でこぼこ1つぶんの長さ（すき間も同じ）
    var bolts = "";
    for (var k = 0; k < 5; k++) {
      var a = k * 2 * Math.PI / 5 - Math.PI / 2;
      bolts += '<circle cx="' + (Math.cos(a) * rimR * 0.62).toFixed(1) + '" cy="' + (Math.sin(a) * rimR * 0.62).toFixed(1) +
        '" r="' + (rimR * 0.12).toFixed(1) + '"/>';
    }
    return part("tire",
      '<g transform="translate(' + cx + ' ' + cy + ')"><g class="spin">' +
        '<circle r="' + base + '" fill="#4a4a4a"/>' +
        '<circle r="' + base + '" fill="none" stroke="#333333" stroke-width="' + lugW + '" stroke-dasharray="' + dash + ' ' + dash + '"/>' +
        '<circle r="' + rimR + '" fill="#c8ccd0" stroke-width="2.5"/>' +
        '<g fill="#8a8a8a" stroke="none"><circle r="' + (rimR * 0.3).toFixed(1) + '"/>' + bolts + '</g>' +
      '</g></g>');
  }
  // うしろのタイヤの上をおおう どろよけ（タイヤに沿った弓形。中心 (100, 161)、外がわ半径 61・内がわ半径 55）
  var TRACTOR_FENDER = "M 44.7 135.2 A 61 61 0 0 1 155.3 135.2 L 149.8 137.7 A 55 55 0 0 0 50.2 137.7 Z";
  var TRACTOR_HOOD = "M 140 160 L 140 124 Q 140 112 152 112 L 232 112 Q 252 112 252 134 L 252 150 Q 252 160 242 160 Z";
  var TRACTOR_COVER = "M 8 185 L 8 167 Q 8 152 23 152 Q 38 152 38 167 L 38 185 Z";
  add({
    id: "tractor",
    name: "とらくたー",
    color: "green",
    width: 270,
    tip: { x: 100, y: 30 },   // 運転席の屋根の上（横幅の 37%）
    workTime: 700,
    draw: function () {
      var g = FIELD_GREEN;
      return shadow(140, 128) +
        // ロータリー：カバー・うで・つめ車。下がるのは .rotary-down、つめ車の回転は .rotary-spin
        part("rotary",
          '<g class="rotary-down">' +
            '<rect x="36" y="160" width="14" height="8" rx="3" fill="#8a8f96"/>' +
            '<path d="' + TRACTOR_COVER + '" fill="' + g.main + '" stroke="none"/>' +
            '<path d="M 13 168 Q 13 158 23 157" fill="none" stroke="' + g.light + '" stroke-width="3.5"/>' +
            '<rect x="11" y="178" width="24" height="5" rx="2" fill="' + g.shade + '" stroke="none"/>' +
            '<path d="' + TRACTOR_COVER + '" fill="none"/>' +
            '<g transform="translate(23 196)"><g class="rotary-spin">' +
              '<g fill="#8a8f96" stroke-width="2">' +
                '<circle cx="0" cy="-6.5" r="4.5"/><circle cx="6.5" cy="0" r="4.5"/>' +
                '<circle cx="0" cy="6.5" r="4.5"/><circle cx="-6.5" cy="0" r="4.5"/>' +
              '</g>' +
              '<circle r="4.5" fill="#c8ccd0" stroke-width="2"/>' +
              '<circle cx="0" cy="-6.5" r="1.6" fill="#c8ccd0" stroke="none"/>' +
            '</g></g>' +
          '</g>') +
        // ボンネットと、うしろのどろよけ、短い煙突（煙は出さない）
        part("body",
          '<rect x="200" y="88" width="9" height="26" rx="2.5" fill="#4a4a4a"/>' +
          '<rect x="198" y="84" width="13" height="7" rx="3.5" fill="#4a4a4a"/>' +
          '<path d="' + TRACTOR_FENDER + '" fill="' + g.main + '"/>' +
          '<rect x="214" y="156" width="16" height="14" rx="3" fill="#8a8f96"/>' +
          '<path d="' + TRACTOR_HOOD + '" fill="' + g.main + '" stroke="none"/>' +
          '<rect x="150" y="116" width="82" height="5" rx="2.5" fill="' + g.light + '" stroke="none"/>' +
          '<rect x="146" y="150" width="100" height="6" rx="3" fill="' + g.shade + '" stroke="none"/>' +
          '<path d="' + TRACTOR_HOOD + '" fill="none"/>' +
          '<g fill="none" stroke-width="2.5">' +
            '<path d="M 156 128 L 176 128"/><path d="M 156 136 L 176 136"/><path d="M 156 144 L 176 144"/>' +
          '</g>') +
        // 運転席（大きな窓、中の人は描かない）。屋根は少しはみ出す
        part("cab",
          '<rect x="60" y="40" width="80" height="65" rx="8" fill="' + g.main + '" stroke="none"/>' +
          '<rect x="64" y="98" width="72" height="5" rx="2.5" fill="' + g.shade + '" stroke="none"/>' +
          '<rect x="60" y="40" width="80" height="65" rx="8" fill="none"/>' +
          '<rect x="68" y="48" width="64" height="50" rx="6" fill="#bfe4f5" stroke-width="2.5"/>' +
          '<rect x="97" y="48" width="6" height="50" fill="' + g.main + '" stroke-width="2"/>' +
          '<g fill="none" stroke="#ffffff" stroke-width="4" opacity="0.7">' +
            '<path d="M 76 90 L 85 58"/><path d="M 108 90 L 117 58"/>' +
          '</g>' +
          '<rect x="54" y="32" width="92" height="13" rx="6" fill="' + g.main + '"/>' +
          '<path d="M 62 37 L 138 37" fill="none" stroke="' + g.light + '" stroke-width="3"/>') +
        tractorTire(100, 161, 54, 8, 24, 26) + tractorTire(222, 189, 26, 6, 16, 12) +
        lights(243, 137, 63, 111);
    },
    css:
      ".kuruma-car .rotary-down, .kuruma-car .rotary-spin { transform-origin: 0 0; }\n" +
      ".kc-tractor.kw-on .rotary-down { animation: kuruma-tractor-down 0.7s ease-in-out; }\n" +
      ".kc-tractor.kw-on .rotary-spin { animation: kuruma-tractor-spin 0.7s ease-in-out; }\n" +
      "@keyframes kuruma-tractor-down { 0% { transform: translateY(0); } 25%, 75% { transform: translateY(5px); }" +
      " 100% { transform: translateY(0); } }\n" +
      "@keyframes kuruma-tractor-spin { 0%, 20% { transform: rotate(0deg); } 80%, 100% { transform: rotate(360deg); } }\n",
    // 「トコトコトコ」：エンジンの音（rumble 95Hz）を、1秒に 9回、深めに大きく・小さくゆらす。
    //   つめ車が回るところ（0.3秒）に、小さな にごった「ザクッ」を1つ。0.7秒
    //   大きさは目安の値（聞きくらべのページで測って、合わせる）
    sound: function () {
      var S = Kuruma.sound;
      if (!S) return;
      var ctx = S.beginSound(0.7, false);
      if (!ctx) return;
      var t = ctx.currentTime;
      //   測った結果（聞きくらべ）：削ったもの RMS 0.776（低い）、ピーク 1.101（高い）。
      //   ゆれを 0.45 → 0.35 に浅くして（平均の大きさを上げる）、大きさを 0.54 → 0.50 に下げ（ピークを下げる）、
      //   やわらかくする高さを 900 → 1000Hz に上げて、スマホで聞こえる 250Hz より上の成分を増やした。
      //   「ザクッ」は 0.2 → 0.12 に小さくし、少し長くして（0.14秒）、立ち上がりをなめらかにした
      //   もう一度測って（ピーク 1.026、削ったもの RMS 0.787）、全体を 1.06倍にした（ピークは 1.1 未満に入る）
      S.rumble(ctx, 95, 90, t, 0.7, 0.53, 1000, 9, 0.35, 0.7);   // トコトコトコ
      S.noise(ctx, t + 0.3, 0.14, 0.127, 800, 0.3);              // ザクッ
    }
  });

  // =====================================================
  // 13. タクシー（taxi、横 270）
  //    ふつうの乗用車の形（ボンネット・屋根・トランクの3段）。屋根に、上がせまい台形のあんどん（文字なし）。むらさき1色
  //    仕事（lamp: true）：うしろのドアが ぱかっと開いて閉じる（ドアの前のはし x 135 を中心に、横 1 → 0.35倍 → 1）。
  //          同時に、あんどんが ぽっとやさしく光る（今のランプと同じ しくみ。点滅しない）
  //    いちばん動いたとき：ドア（窓・取っ手ごと）は 横 43 × 0.35 ≒ 15 にちぢみ、x 120〜135 におさまる。枠の中
  // =====================================================
  var TAXI_BODY = "M 15 185 L 15 148 Q 15 138 25 138 L 70 138 Q 80 138 84 128 L 92 106 Q 96 98 106 98 L 178 98 " +
    "Q 188 98 192 106 L 202 132 Q 204 142 214 142 L 240 143 Q 258 146 258 162 L 258 185 Q 258 195 248 195 L 25 195 " +
    "Q 15 195 15 185 Z";
  add({
    id: "taxi",
    name: "たくしー",
    color: "purple",
    width: 270,
    tip: { x: 100, y: 96 },   // 屋根の上、あんどんの左（横幅の 37%）
    workTime: 700,
    lamp: true,
    draw: function () {
      var p = PURPLE;
      return shadow(138, 124) +
        part("body",
          '<path d="' + TAXI_BODY + '" fill="' + p.main + '" stroke="none"/>' +
          '<path d="M 24 143 L 68 143" fill="none" stroke="' + p.light + '" stroke-width="4"/>' +
          '<path d="M 214 147 L 240 148" fill="none" stroke="' + p.light + '" stroke-width="4"/>' +
          '<rect x="20" y="184" width="232" height="7" rx="3.5" fill="' + p.shade + '" stroke="none"/>' +
          '<path d="' + TAXI_BODY + '" fill="none"/>' +
          // うしろのドアの内がわ（ドアが開いたとき、穴にならないように）。人は描かない
          '<path d="M 94 184 L 94 112 Q 94 106 100 106 L 127 106 Q 133 106 133 112 L 133 184 Z" fill="#dfe3e8" stroke-width="2"/>' +
          '<rect x="150" y="150" width="12" height="4" rx="2" fill="' + LINE + '" stroke="none"/>' +
          '<rect x="248" y="178" width="14" height="11" rx="4" fill="#c8ccd0"/>') +
        // 前の窓だけ（うしろのドアの窓は、ドアの中）
        part("window",
          '<path d="M 142 136 L 142 112 Q 142 106 149 106 L 180 106 Q 186 106 189 111 L 198 133 Q 199 136 195 136 Z"' +
            ' fill="#bfe4f5" stroke-width="2.5"/>' +
          '<g fill="none" stroke="#ffffff" stroke-width="4" opacity="0.7">' +
            '<path d="M 151 130 L 159 112"/><path d="M 162 130 L 170 112"/>' +
          '</g>') +
        // うしろのドア：ドアの前のはしのまん中 (135, 145) が (0, 0)
        part("door",
          '<g transform="translate(135 145)"><g class="door-open">' +
            '<path d="M -43 41 L -43 -33 Q -43 -41 -35 -41 L -8 -41 Q 0 -41 0 -33 L 0 41 Z" fill="' + p.main + '"/>' +
            '<rect x="-39" y="34" width="35" height="4" rx="2" fill="' + p.shade + '" stroke="none"/>' +
            '<path d="M -38 -9 L -38 -31 Q -38 -37 -32 -37 L -10 -37 Q -4 -37 -4 -31 L -4 -9 Z" fill="#bfe4f5" stroke-width="2.5"/>' +
            '<path d="M -32 -13 L -26 -31" fill="none" stroke="#ffffff" stroke-width="4" opacity="0.7"/>' +
            '<rect x="-16" y="6" width="11" height="4" rx="2" fill="' + LINE + '" stroke="none"/>' +
          '</g></g>') +
        // 光の輪（うすいクリーム色。x 100〜174、y 64〜112）。今の glowPart は赤いので、ここで描く
        '<g data-part="glow">' +
          '<ellipse cx="137" cy="88" rx="37" ry="24" fill="#fff3c4" opacity="0.35"/>' +
          '<ellipse cx="137" cy="88" rx="27" ry="16" fill="#ffe9a0" opacity="0.4"/>' +
        '</g>' +
        // あんどん：上がせまい台形（文字・マークなし）。.lit が光る
        part("andon",
          '<path d="M 122 98 L 127 86 Q 129 80 135 80 L 139 80 Q 145 80 147 86 L 152 98 Z" fill="#fff3c4"/>' +
          '<path class="lit" d="M 126 96 L 130 87 Q 131 83 135 83 L 139 83 Q 143 83 144 87 L 148 96 Z" fill="#fffbe6" stroke="none"/>') +
        lights(252, 160, 18, 156) +
        tire(70, 23) + tire(205, 23);
    },
    css:
      ".kuruma-car .door-open { transform-origin: 0 0; }\n" +
      ".kc-taxi.kw-on .door-open { animation: kuruma-taxi-door 0.7s ease-in-out; }\n" +
      "@keyframes kuruma-taxi-door { 0% { transform: scale(1, 1); } 28%, 48% { transform: scale(0.35, 1); }" +
      " 76%, 100% { transform: scale(1, 1); } }\n",
    // 「ブルン・パタン」：止まっているエンジンの音（rumble 90Hz、ゆれ浅め）の上に、
    //   はじめに ドアの「カチャ」、0.45秒あとに 閉じる「パタン」（低い sine ＋ 小さな にごり。小さく まるく）。0.75秒
    //   大きさは目安の値（聞きくらべのページで測って、合わせる）
    sound: function () {
      var S = Kuruma.sound;
      if (!S) return;
      var ctx = S.beginSound(0.75, false);
      if (!ctx) return;
      var t = ctx.currentTime;
      S.rumble(ctx, 90, 88, t, 0.75, 0.46, 800, 5, 0.1, 0.7);   // ブルン
      //   測った結果（聞きくらべ）：ピーク 1.283（高い）、削ったもの RMS 0.894。
      //   ピークをつくっていた短い強い音を、小さく・少し長く（なめらかに）した：
      //   カチャ 0.12 → 0.07（0.05 → 0.08秒、はじめのエンジンの立ち上がりと重ならないよう 0.04秒あとに）、
      //   パ 0.25 → 0.12（0.15 → 0.22秒）、タン 0.1 → 0.05（0.1 → 0.15秒）
      S.noise(ctx, t + 0.04, 0.08, 0.07, 1400);                  // カチャ
      S.tone(ctx, "sine", 110, 80, t + 0.45, 0.22, 0.12);        // パ（低くまるい）
      S.noise(ctx, t + 0.45, 0.15, 0.05, 500, 0.3);              // タン（小さく）
    }
  });

  // =====================================================
  // 14. レッカーしゃ（tow、横 300）
  //    右に白の運転席、うしろに青の低い荷台と道具箱（白いライン）。荷台の上から、うしろ（左）へななめに上がる、太くて短い うで。
  //    うでの先の滑車から ロープと まるいフックがたれる（引っぱられる車は描かない）
  //    仕事：うでが付け根 (120, 120) を中心に、先が上がる向きに 8度 上がり、同時にロープがちぢんで
  //          フックが 12px 上がる（まき取る）。そのあと戻る。フックは、うでの先についていき、まっすぐ下を向いたまま
  //          （クレーンしゃと同じ作り方：うでと同じ中心・同じ角度で動かし、中で逆の角度に回す）
  //    いちばん動いたとき（214度 → 222度）：滑車は (48.3, 55.4)、上のはし y 48.4（線をふくめて 47）、
  //      フックの下のはし y 110 くらい、x 36〜61（荷台の x 75 とは 14px あく）。ふだんの形は、フックの左のはし x 29。枠の中
  // =====================================================
  // 荷台（x 75〜204、y 142〜168）と、道具箱（x 140〜204、y 110〜168）のひと続きの形
  var TOW_BOX = "M 75 152 Q 75 142 85 142 L 140 142 L 140 116 Q 140 110 146 110 L 198 110 Q 204 110 204 116 " +
    "L 204 160 Q 204 168 196 168 L 83 168 Q 75 168 75 160 Z";
  var TOW_HOOK = "M 0 42 L 0 46 Q 8 46 8 53 Q 8 60 0 60 Q -7 60 -7 54";
  add({
    id: "tow",
    name: "れっかーしゃ",
    color: "blue",
    width: 300,
    tip: { x: 160, y: 106 },   // 道具箱の上（横幅の 53%。うでより右）
    workTime: 700,
    draw: function () {
      var p = BLUE;
      return shadow(150, 135) +
        chassis(75, 287) +
        part("box",
          '<path d="' + TOW_BOX + '" fill="' + p.main + '" stroke="none"/>' +
          '<rect x="80" y="145" width="55" height="4" rx="2" fill="#ffffff" stroke="none"/>' +
          '<rect x="146" y="114" width="52" height="4" rx="2" fill="#ffffff" stroke="none"/>' +
          '<rect x="80" y="161" width="118" height="4" rx="2" fill="' + p.shade + '" stroke="none"/>' +
          '<path d="' + TOW_BOX + '" fill="none"/>' +
          '<path d="M 172 120 L 172 158" fill="none" stroke-width="2"/>' +
          '<rect x="159" y="134" width="8" height="4" rx="2" fill="' + LINE + '" stroke="none"/>' +
          '<rect x="177" y="134" width="8" height="4" rx="2" fill="' + LINE + '" stroke="none"/>') +
        // うで：付け根 (120, 120) が (0, 0)。214度の向きに、長さ 96.5。付け根の台とドラムは動かない
        part("boom",
          '<rect x="106" y="126" width="28" height="18" rx="5" fill="#6e737a"/>' +
          '<g transform="translate(120 120)"><g class="boom-rot"><g transform="rotate(214)">' +
            '<rect x="0" y="-9" width="96.5" height="18" rx="6" fill="#8a8f96"/>' +
            '<rect x="6" y="-5" width="82" height="4" rx="2" fill="#aab0b6" stroke="none"/>' +
            '<rect x="6" y="2" width="82" height="5" rx="2.5" fill="#6e737a" stroke="none"/>' +
            '<circle cx="96.5" cy="0" r="7" fill="#c8ccd0" stroke-width="2.5"/>' +
            '<circle cx="96.5" cy="0" r="2" fill="' + LINE + '" stroke="none"/>' +
          '</g></g>' +
          '<circle r="12" fill="#c8ccd0"/>' +
          '<circle r="4" fill="#8a8f96" stroke-width="2"/>' +
          '</g>') +
        // ロープとフック：うでと同じ動きで先についていき（.hook-follow）、滑車の場所へ移してから、
        // 向きを元に戻して（rotate(-214) と .hook-upright）、まっすぐ下へ描く
        part("hook",
          '<g transform="translate(120 120)"><g class="hook-follow"><g transform="rotate(214)">' +
            '<g transform="translate(96.5 0)"><g transform="rotate(-214)"><g class="hook-upright">' +
              '<g class="rope-short"><path d="M 0 0 L 0 34" fill="none" stroke-width="2"/></g>' +
              '<g class="hook-rise">' +
                '<rect x="-7" y="32" width="14" height="10" rx="3" fill="#c8ccd0" stroke-width="2.5"/>' +
                '<path d="' + TOW_HOOK + '" fill="none" stroke-width="8"/>' +
                '<path d="' + TOW_HOOK + '" fill="none" stroke="#c8ccd0" stroke-width="4"/>' +
              '</g>' +
            '</g></g></g>' +
          '</g></g></g>') +
        cab(209, 290, 95, 195, TOWWHITE) +
        lights(285, 161, 78, 170) +
        tire(105) + tire(165) + tire(250);
    },
    css:
      ".kuruma-car .boom-rot, .kuruma-car .hook-follow, .kuruma-car .hook-upright, .kuruma-car .hook-rise," +
      " .kuruma-car .rope-short { transform-origin: 0 0; }\n" +
      /* うでと、フックの位置は、同じ動き（同じ角度・同じ時間）。フックは逆の角度で回して、まっすぐ下を向いたままにする */
      ".kc-tow.kw-on .boom-rot, .kc-tow.kw-on .hook-follow { animation: kuruma-tow-boom 0.7s ease-in-out; }\n" +
      ".kc-tow.kw-on .hook-upright { animation: kuruma-tow-upright 0.7s ease-in-out; }\n" +
      ".kc-tow.kw-on .hook-rise { animation: kuruma-tow-rise 0.7s ease-in-out; }\n" +
      ".kc-tow.kw-on .rope-short { animation: kuruma-tow-rope 0.7s ease-in-out; }\n" +
      "@keyframes kuruma-tow-boom { 0% { transform: rotate(0deg); } 35%, 65% { transform: rotate(8deg); }" +
      " 100% { transform: rotate(0deg); } }\n" +
      "@keyframes kuruma-tow-upright { 0% { transform: rotate(0deg); } 35%, 65% { transform: rotate(-8deg); }" +
      " 100% { transform: rotate(0deg); } }\n" +
      "@keyframes kuruma-tow-rise { 0% { transform: translateY(0); } 35%, 65% { transform: translateY(-12px); }" +
      " 100% { transform: translateY(0); } }\n" +
      /* ロープの長さ 34 → 22（34 − 12） */
      "@keyframes kuruma-tow-rope { 0% { transform: scale(1, 1); } 35%, 65% { transform: scale(1, 0.647); }" +
      " 100% { transform: scale(1, 1); } }\n",
    // 「カラカラカラ・カチャン」：まき取る機械の音（rumble 110Hz）に、小さな「カラ」を 0.075秒おきに7つ、
    //   最後に「カチャン」。上がっていく音は使わない（クレーンしゃの「ウィーン」と聞き分けるため）。0.7秒
    //   大きさは目安の値（聞きくらべのページで測って、合わせる）
    sound: function () {
      var S = Kuruma.sound;
      if (!S) return;
      var ctx = S.beginSound(0.7, false);
      if (!ctx) return;
      var t = ctx.currentTime;
      S.rumble(ctx, 110, 105, t, 0.65, 0.5, 900, 6, 0.15, 0.7);   // まき取る機械の音
      for (var i = 0; i < 7; i++) {
        S.noise(ctx, t + 0.05 + i * 0.075, 0.03, 0.12, 1500);      // カラ
      }
      S.noise(ctx, t + 0.6, 0.06, 0.2, 1800);                      // カチャン
    }
  });

  // =====================================================
  // 15. スポーツカー（sports、横 280）
  //    低くて長い、なめらかな しずくの形。まんなかに小さなまるい屋根（ガラス）。タイヤ2つ（上にまるいくぼみ）
  //    にじいろ：ななめの帯（はば 30、6色で 180 ごとにくり返す）を、車体の形の切りぬきの中だけに描く
  //    仕事（workTime 800）：帯が、前から うしろへ（左へ）6色ぶん（180）すーっと流れる。1回流れて止まるだけ
  //      （6本ぶん動くと同じ模様に戻るので、つなぎ目が見えない）。帯は切りぬきの中なので、枠の外に出ない
  //    実在の車種に似せない：丸い小型車のようにせず、低く長く、屋根のふくらみを小さくした
  //    車体の上のはし y 112（図鑑でいちばん低い）、前のはし x 268
  // =====================================================
  var SPORTS_BODY = "M 15 185 Q 15 168 40 160 Q 70 150 92 128 Q 100 112 125 112 Q 160 112 178 128 " +
    "Q 190 142 215 150 Q 262 158 268 172 L 268 185 Q 268 195 258 195 L 25 195 Q 15 195 15 185 Z";
  var RAINBOW = ["#e5483c", "#f39a3d", "#f7c33c", "#5cb85c", "#4a90d9", "#9b86d6"];
  add({
    id: "sports",
    name: "すぽーつかー",
    color: "rainbow",
    width: 280,
    tip: { x: 135, y: 110 },   // 屋根の上（横幅の 48%）
    workTime: 800,
    draw: function (uid) {
      var clip = uid + "sports-body";
      // ななめの帯（下 y 220 から上 y 100 へ、右に 44 ずれる）。30 ずつ 18本。6本（180）動くと同じ模様
      var bands = "";
      for (var a = -60, i = 0; a <= 450; a += 30, i++) {
        // 右はしを 1 だけ重ねて、帯のつなぎ目に すき間（かげにしたときの うすい線）ができないようにする
        bands += '<path d="M ' + a + ' 220 L ' + (a + 31) + ' 220 L ' + (a + 75) + ' 100 L ' + (a + 44) + ' 100 Z" fill="' +
          RAINBOW[i % 6] + '"/>';
      }
      return shadow(142, 128) +
        // リアウイング（うしろの羽根）：車体のうしろ（左）の上。支柱2本は車体のうしろにかくれ、かげにしたときも車体とつながる
        part("wing",
          '<rect x="26" y="146" width="6" height="21" rx="2" fill="#4a4f5a"/>' +
          '<rect x="44" y="146" width="6" height="19" rx="2" fill="#4a4f5a"/>' +
          '<rect x="13" y="136" width="49" height="11" rx="5" fill="#3d4452"/>' +
          '<rect x="18" y="139" width="39" height="2.5" rx="1.2" fill="#7a8499" stroke="none"/>' +
          '<rect x="12" y="131" width="6" height="19" rx="2.5" fill="#3d4452"/>' +
          '<rect x="57" y="131" width="6" height="19" rx="2.5" fill="#3d4452"/>') +
        part("body",
          '<clipPath id="' + clip + '"><path d="' + SPORTS_BODY + '"/></clipPath>' +
          '<g clip-path="url(#' + clip + ')" stroke="none">' +
            '<rect x="0" y="90" width="' + 280 + '" height="130" fill="' + RAINBOW[0] + '"/>' +   // 帯の下の下地（動かない）
            '<g class="stripe">' + bands + '</g>' +
            '<rect x="10" y="184" width="270" height="14" fill="' + LINE + '" opacity="0.15"/>' +
            // タイヤの上のまるいくぼみ
            '<circle cx="65" cy="191" r="28" fill="#3a2a16" opacity="0.45"/>' +
            '<circle cx="215" cy="191" r="28" fill="#3a2a16" opacity="0.45"/>' +
            '<path d="M 100 132 Q 112 117 130 117" fill="none" stroke="#ffffff" stroke-width="4" opacity="0.5"/>' +
          '</g>' +
          '<path d="' + SPORTS_BODY + '" fill="none"/>') +
        // 屋根のガラス（小さなまるい形）
        part("window",
          '<path d="M 102 146 Q 106 126 126 123 L 146 123 Q 164 126 172 146 Z" fill="#bfe4f5" stroke-width="2.5"/>' +
          '<g fill="none" stroke="#ffffff" stroke-width="4" opacity="0.7">' +
            '<path d="M 116 141 L 125 128"/><path d="M 128 141 L 137 128"/>' +
          '</g>') +
        lights(260, 170, 19, 176) +
        tire(65, 24) + tire(215, 24);
    },
    css:
      ".kc-sports.kw-on .stripe { animation: kuruma-sports-stripe 0.8s ease-in-out; }\n" +
      "@keyframes kuruma-sports-stripe { from { transform: translateX(0); } to { transform: translateX(-180px); } }\n",
    // 「ブォン！」：エンジンをふかす音。sawtooth 120 → 240 → 160Hz（1100Hz でやわらかく）、0.65秒。
    //   走りさる「ブーーン」（上がりつづける）と聞き分けられるよう、一度上がってから下がる形
    //   大きさは目安の値（聞きくらべのページで測って、合わせる）
    sound: function () {
      var S = Kuruma.sound;
      if (!S) return;
      var ctx = S.beginSound(0.65, false);
      if (!ctx) return;
      var t = ctx.currentTime;
      //   測った結果（聞きくらべ）：削ったもの RMS 1.361、ピーク 0.813 → 0.70倍にした（0.42 → 0.294）
      S.glide(ctx, "sawtooth", [120, 240, 160], t, 0.65, 0.294, 1100, 0.05, 0.7);
    }
  });

  // =====================================================
  // 16. ロードローラー（roller、横 290）
  //    前に大きな鉄のローラー（半径 40）、うしろに少し小さいローラー（半径 34）。あいだにエンジンの車体。
  //    まんなかに、柱で支えた屋根と、いすの背もたれ（人は描かない）。うしろに短い煙突（煙なし）
  //    仕事：前とうしろのローラーが 30度 回り（「ごろん」）、前の小さな でこぼこ（dirt）がぺたんこになって戻る。
  //          回す .roller-turn は、走るときの .spin の中に入れ子にした（走りながらさわっても、どちらも こわれない）
  //    いちばん動いたとき：でこぼこは 横 1.2倍で x 273〜287（枠の中）。ローラーは回るだけで、場所は動かない
  // =====================================================
  // ローラー1つ。中心 (cx, cy)、半径 r。横の板と、回るのが見えるボルト
  function rollerDrum(cx, cy, r) {
    var plate = Math.round(r * 0.7);
    var bolts = "";
    for (var k = 0; k < 5; k++) {
      var a = k * 2 * Math.PI / 5 - Math.PI / 2;
      bolts += '<circle cx="' + (Math.cos(a) * r * 0.42).toFixed(1) + '" cy="' + (Math.sin(a) * r * 0.42).toFixed(1) +
        '" r="3"/>';
    }
    return part("roller",
      '<g transform="translate(' + cx + ' ' + cy + ')"><g class="spin"><g class="roller-turn">' +
        '<circle r="' + r + '" fill="#9aa1a8"/>' +
        '<circle r="' + (r - 7) + '" fill="none" stroke="#8a9097" stroke-width="2.5"/>' +
        '<circle r="' + plate + '" fill="#c8ccd0" stroke-width="2.5"/>' +
        '<g fill="#8a8f96" stroke="none">' + bolts + '</g>' +
        '<circle r="5" fill="#8a8f96" stroke-width="2"/>' +
      '</g></g></g>');
  }
  add({
    id: "roller",
    name: "ろーどろーらー",
    color: "orange",
    width: 290,
    tip: { x: 120, y: 38 },   // 屋根の上（横幅の 41%）
    workTime: 700,
    draw: function () {
      var o = ORANGE;
      return shadow(145, 130) +
        // 前のローラーの前の、低い土のでこぼこ（専用の部品 dirt）。下のはしのまん中 (279.5, 215) が (0, 0)
        part("dirt",
          '<g transform="translate(279.5 215)"><g class="dirt-squash">' +
            '<path d="M -5.5 0 Q -5 -8 0 -10 Q 5 -8 5.5 0 Z" fill="#a9744a" stroke-width="2.5"/>' +
          '</g></g>') +
        rollerDrum(62, 181, 34) + rollerDrum(232, 175, 40) +
        // 車体（エンジン）と、短い煙突、うしろのローラーの軸
        part("body",
          '<rect x="48" y="90" width="9" height="34" rx="2.5" fill="#4a4a4a"/>' +
          '<rect x="46" y="86" width="13" height="7" rx="3.5" fill="#4a4a4a"/>' +
          '<rect x="40" y="120" width="160" height="48" rx="12" fill="' + o.main + '" stroke="none"/>' +
          '<rect x="48" y="124" width="144" height="5" rx="2.5" fill="' + o.light + '" stroke="none"/>' +
          '<rect x="48" y="158" width="144" height="6" rx="3" fill="' + o.shade + '" stroke="none"/>' +
          '<rect x="40" y="120" width="160" height="48" rx="12" fill="none"/>' +
          '<circle cx="62" cy="181" r="8" fill="' + o.main + '"/>') +
        // 前のローラーをつかむ わくと軸
        part("frame",
          '<rect x="224" y="148" width="16" height="27" rx="3" fill="' + o.main + '"/>' +
          '<rect x="186" y="128" width="92" height="22" rx="8" fill="' + o.main + '"/>' +
          '<rect x="192" y="132" width="80" height="4" rx="2" fill="' + o.light + '" stroke="none"/>' +
          '<circle cx="232" cy="175" r="8" fill="' + o.main + '"/>') +
        // 屋根と柱2本（太さ 11）と、いすの背もたれ。人は描かない
        part("cab",
          '<rect x="75" y="50" width="11" height="72" rx="3" fill="' + o.shade + '"/>' +
          '<rect x="155" y="50" width="11" height="72" rx="3" fill="' + o.shade + '"/>' +
          '<rect x="100" y="82" width="14" height="40" rx="6" fill="#8a8f96"/>' +
          '<rect x="100" y="112" width="34" height="10" rx="4" fill="#8a8f96"/>' +
          '<rect x="70" y="40" width="100" height="12" rx="6" fill="' + o.main + '"/>' +
          '<path d="M 78 45 L 162 45" fill="none" stroke="' + o.light + '" stroke-width="3"/>') +
        lights(266, 139, 44, 135);
    },
    css:
      ".kuruma-car .roller-turn { transform-origin: 0 0; }\n" +
      ".kc-roller.kw-on .roller-turn { animation: kuruma-roller-turn 0.7s ease-in-out; }\n" +
      ".kc-roller.kw-on .dirt-squash { animation: kuruma-roller-dirt 0.7s ease-in-out; }\n" +
      "@keyframes kuruma-roller-turn { 0% { transform: rotate(0deg); } 40%, 55% { transform: rotate(30deg); }" +
      " 100% { transform: rotate(0deg); } }\n" +
      "@keyframes kuruma-roller-dirt { 0%, 30% { transform: scale(1, 1); } 50%, 65% { transform: scale(1.2, 0.3); }" +
      " 100% { transform: scale(1, 1); } }\n",
    // 「ブルルルル・ぺたっ」：重い機械の音（rumble 85Hz）を 1秒に 30回 細かくふるわせ、
    //   0.3秒に 小さく まるい「ぺたっ」。0.7秒
    //   大きさは目安の値（聞きくらべのページで測って、ごみしゅうしゅうしゃ・ミキサーしゃと聞き分けられるか確かめる）
    sound: function () {
      var S = Kuruma.sound;
      if (!S) return;
      var ctx = S.beginSound(0.7, false);
      if (!ctx) return;
      var t = ctx.currentTime;
      //   測った結果（聞きくらべ）：削ったもの RMS 0.766、ピーク 1.025 → 1.06倍にした
      S.rumble(ctx, 85, 82, t, 0.7, 0.53, 900, 30, 0.3, 0.7);  // ブルルルル
      S.noise(ctx, t + 0.3, 0.08, 0.16, 500);                   // ぺたっ
    }
  });

  // =====================================================
  // 17. バス（bus、横 310）
  //    長い、角のまるい箱。上が白、下が青（さかい目はまっすぐ1本）。横に窓5枚、前に大きな窓と折れ戸のドア。
  //    文字・行き先の表示・ロゴ・広告は描かない
  //    仕事：前のドアが開いて閉じる。2枚のとびらが、それぞれ外がわのはしを中心に 横 1 → 0.25倍 → 1。
  //          とびらのうしろは、うすい灰の「ステップ」（車体の中に描いてある）。人は描かない
  //    いちばん動いたとき：とびらは ちぢむだけで、枠の外に出ない
  // =====================================================
  var BUS_BODY = "M 28 58 L 286 58 Q 302 58 302 74 L 302 179 Q 302 195 286 195 L 28 195 Q 12 195 12 179 L 12 74 Q 12 58 28 58 Z";
  var BUS_LOWER = "M 12 138 L 302 138 L 302 179 Q 302 195 286 195 L 28 195 Q 12 195 12 179 Z";
  add({
    id: "bus",
    name: "ばす",
    color: "blue",
    width: 310,
    tip: { x: 140, y: 56 },   // 屋根の上（横幅の 45%）
    workTime: 700,
    draw: function () {
      var wins = "";
      var lines = "";
      for (var i = 0; i < 5; i++) {
        var x = 40 + i * 36;
        wins += '<rect x="' + x + '" y="74" width="31" height="48" rx="5" fill="#bfe4f5" stroke-width="2.5"/>';
        lines += '<path d="M ' + (x + 6) + ' 114 L ' + (x + 14) + ' 84"/>';
      }
      return shadow(157, 145) +
        part("body",
          '<path d="' + BUS_BODY + '" fill="#ffffff" stroke="none"/>' +
          '<rect x="18" y="126" width="278" height="8" rx="4" fill="#e3e8ee" stroke="none"/>' +
          '<path d="' + BUS_LOWER + '" fill="#4a90d9" stroke="none"/>' +
          '<rect x="18" y="142" width="278" height="5" rx="2.5" fill="#76b0ea" stroke="none"/>' +
          '<rect x="18" y="184" width="278" height="6" rx="3" fill="#2f6fb4" stroke="none"/>' +
          '<path d="' + BUS_BODY + '" fill="none"/>' +
          // ドアのあな：うすい灰のステップ（とびらが ちぢんでも、穴にならない）
          '<rect x="245" y="76" width="33" height="112" rx="4" fill="#dfe3e8" stroke-width="2"/>' +
          '<path d="M 247 166 L 276 166 M 247 177 L 276 177" fill="none" stroke="#b8bec6" stroke-width="2"/>') +
        part("window",
          wins +
          '<rect x="282" y="70" width="18" height="65" rx="5" fill="#bfe4f5" stroke-width="2.5"/>' +
          '<g fill="none" stroke="#ffffff" stroke-width="4" opacity="0.7">' + lines +
            '<path d="M 288 124 L 293 84"/></g>') +
        // 折れ戸のとびら2枚。左は x 245、右は x 278 が、それぞれ回す中心 (0, 0)
        part("door",
          '<g transform="translate(245 132)"><g class="door-leaf">' +
            '<rect x="0" y="-56" width="16.5" height="58" rx="3" fill="#bfe4f5" stroke-width="2.5"/>' +
            '<rect x="0" y="2" width="16.5" height="54" rx="3" fill="#4a90d9" stroke-width="2.5"/>' +
            '<path d="M 4 -8 L 9 -46" fill="none" stroke="#ffffff" stroke-width="3" opacity="0.7"/>' +
          '</g></g>' +
          '<g transform="translate(278 132)"><g class="door-leaf">' +
            '<rect x="-16.5" y="-56" width="16.5" height="58" rx="3" fill="#bfe4f5" stroke-width="2.5"/>' +
            '<rect x="-16.5" y="2" width="16.5" height="54" rx="3" fill="#4a90d9" stroke-width="2.5"/>' +
            '<path d="M -12 -8 L -7 -46" fill="none" stroke="#ffffff" stroke-width="3" opacity="0.7"/>' +
          '</g></g>') +
        lights(293, 160, 20, 170) +
        tire(75, 23) + tire(215, 23);
    },
    css:
      ".kuruma-car .door-leaf { transform-origin: 0 0; }\n" +
      ".kc-bus.kw-on .door-leaf { animation: kuruma-bus-door 0.7s ease-in-out; }\n" +
      "@keyframes kuruma-bus-door { 0% { transform: scale(1, 1); } 30%, 55% { transform: scale(0.25, 1); }" +
      " 85%, 100% { transform: scale(1, 1); } }\n",
    // 「プシュー」：止まっているエンジンの低い音（rumble 85Hz、ゆれ浅め）の上に、空気の音を高さを下げながら3つ重ねる
    //   （2200Hz → 1500Hz → 900Hz。0.65秒で鳴り終わる）。「ピンポン」は使わない。0.65秒
    //   大きさは目安の値（聞きくらべのページで測って、合わせる）
    sound: function () {
      var S = Kuruma.sound;
      if (!S) return;
      var ctx = S.beginSound(0.65, false);
      if (!ctx) return;
      var t = ctx.currentTime;
      S.rumble(ctx, 85, 85, t, 0.65, 0.45, 900, 5, 0.1, 0.7);   // 止まっているエンジン
      S.noise(ctx, t, 0.2, 0.08, 2200, 0.5);                     // プ（小さめ）
      S.noise(ctx, t + 0.1, 0.3, 0.2, 1500, 0.55);               // シュー（いちばん大きい）
      S.noise(ctx, t + 0.25, 0.4, 0.15, 900, 0.55);              // ー（低くなって小さくなる）
    }
  });

  // =====================================================
  // 18. 2階建てバス（doubledecker、横 300）
  //    とても背の高い、角のまるい赤い箱。窓が上5枚・下4枚の2列、前に上下2段の窓と、動かないドア。
  //    実在の町のバスの印・路線の表示・広告は描かない
  //    仕事（lamp: true、workTime 0）：窓に やさしい あかりがともる。窓と同じ形の .lit だけが光る（形は動かない。点滅しない）
  //    車体の上のはし y 18
  // =====================================================
  var DD_BODY = "M 37 18 L 268 18 Q 290 18 290 40 L 290 173 Q 290 195 268 195 L 37 195 Q 15 195 15 173 L 15 40 Q 15 18 37 18 Z";
  add({
    id: "doubledecker",
    name: "にかいだてばす",
    color: "red",
    width: 300,
    tip: { x: 135, y: 16 },   // 屋根の上（横幅の 45%）
    workTime: 0,
    lamp: true,
    draw: function () {
      var wins = "";   // 窓の絵
      var lits = "";   // 窓と同じ形の、光る重ね
      var lines = "";
      var rects = [];
      var i;
      for (i = 0; i < 5; i++) rects.push([30 + i * 42, 34, 36, 40]);       // 上の段
      rects.push([244, 34, 36, 40]);                                       // 前の上の段
      for (i = 0; i < 4; i++) rects.push([30 + i * 52, 96, 42, 40]);       // 下の段
      rects.push([250, 102, 20, 34]);                                      // 前のドアのガラス
      for (i = 0; i < rects.length; i++) {
        var r = rects[i];
        wins += '<rect x="' + r[0] + '" y="' + r[1] + '" width="' + r[2] + '" height="' + r[3] + '" rx="5" fill="#bfe4f5" stroke-width="2.5"/>';
        lits += '<rect class="lit" x="' + r[0] + '" y="' + r[1] + '" width="' + r[2] + '" height="' + r[3] + '" rx="5" fill="#fff3c4" stroke="none"/>';
        lines += '<path d="M ' + (r[0] + 6) + ' ' + (r[1] + r[3] - 6) + ' L ' + (r[0] + 13) + ' ' + (r[1] + 8) + '"/>';
      }
      return shadow(152, 138) +
        part("body",
          '<path d="' + DD_BODY + '" fill="#e5483c" stroke="none"/>' +
          '<rect x="24" y="21" width="242" height="5" rx="2.5" fill="#f2705f" stroke="none"/>' +
          '<rect x="15" y="78" width="275" height="14" fill="#f2705f" stroke="none"/>' +
          '<rect x="22" y="182" width="261" height="7" rx="3" fill="#c4352b" stroke="none"/>' +
          '<path d="' + DD_BODY + '" fill="none"/>' +
          // 前のドア（動かない。線と取っ手だけ）
          '<rect x="245" y="96" width="30" height="92" rx="4" fill="none" stroke-width="2.5"/>' +
          '<path d="M 260 138 L 260 186" fill="none" stroke-width="2"/>' +
          '<rect x="264" y="154" width="5" height="12" rx="2" fill="' + LINE + '" stroke="none"/>') +
        part("window",
          wins +
          '<g fill="none" stroke="#ffffff" stroke-width="3" opacity="0.7">' + lines + '</g>' +
          lits) +
        lights(283, 165, 22, 172) +
        tire(70, 23) + tire(210, 23);
    },
    // 「ブロロロン」：大きなエンジンの音。rumble 70 → 95Hz、1秒に 12回ゆれる、950Hz でやわらかく。0.75秒
    //   大きさは目安の値（聞きくらべのページで測って、合わせる）
    sound: function () {
      var S = Kuruma.sound;
      if (!S) return;
      var ctx = S.beginSound(0.75, false);
      if (!ctx) return;
      var t = ctx.currentTime;
      S.rumble(ctx, 70, 95, t, 0.75, 0.52, 950, 12, 0.2, 0.7);
    }
  });

  // =====================================================
  // 19. ホイールローダー（loader、横 300）図鑑のアップデート2
  //    同じ大きさの、でこぼこの太いタイヤが前とうしろに1つずつ。まんなかに窓の大きな高い運転席、
  //    うしろ（左）にエンジンの箱と短い煙突（煙なし）。前（右）へ、運転席の前から のびるうで1本と、大きなバケット
  //    オレンジ1色（タイヤのホイールは灰。黄と黒のしま・文字・マークは描かない）
  //    仕事（0.7秒）：うでが付け根 (140, 102) を中心に、先が上がる向きに 55度 上がり、うでが上がりきるころから
  //          バケットがバケットの付け根を中心に 25度 かたむく（すくって たかく もちあげる）。そのあと戻る。
  //          バケットは、うで（.loader-lift）の中に入れ子にした .loader-curl で回す
  //    うでは (0, 0) から (82.2, 49.5)（長さ 96、向き 31.05度）。ふだんのバケットの付け根は (222.2, 151.5)
  //    いちばん右に来るのは、うでが水平（向き 0度）になる途中（うで 31度 上がったころ。バケットは まだ ほとんど かたむいていない）：
  //      バケットの付け根 ≒ (140 ＋ 96, 102) ＝ (236, 102 − 0)。バケットの形（付け根が (0, 0)）は、横 −9〜+34、縦 −26〜+46。
  //      31度（左回り）回すと、x' ＝ 0.857x ＋ 0.515y、いちばん右（前の先 (33.3, 44)）：28.5 ＋ 22.7 ＝ 51.2
  //      → x 287.2（線をふくめて 288.7）。前に測ったとき（長さ 108・バケット 20度）は、計算の 301 に対して 305 だったので、
  //      測ったときの差（＋4）を足しても、x 293 くらい（枠 300 の中）
  //    いちばん動いたとき（うで 55度 ＋ バケット 25度 ＝ バケットは合わせて 80度 回る）：
  //      うでの向き 31.05度 → −23.95度（右上がり）。バケットの付け根 ≒ (140 ＋ 96 × cos23.95°, 102 − 96 × sin23.95°) ≒ (227.7, 63.0)
  //        x' ＝ 0.174x ＋ 0.985y、y' ＝ −0.985x ＋ 0.174y
  //        いちばん右（(28, 46)）：x' ≒ 4.9 ＋ 45.3 ＝ 50.2 → x 277.9
  //        前の先（(33.3, 44)）：y' ≒ −32.8 ＋ 7.6 ＝ −25.2 → y 37.8。運転席の屋根（上のはし y 41.5）より高い
  //        いちばん上（(33, 38)）：y' ≒ −32.5 ＋ 6.6 ＝ −25.9 → y 37.1（線をふくめて 35.6）。枠の上 y 0 の中
  //      ふだんの形は、バケットの右はし x 256（線をふくめて 257.5）、下のはし y 197.5（タイヤの下 y 215 より上）
  // =====================================================
  // 本体：エンジンの箱（うしろ・左）→ 運転席の下 → 前の台 のひと続きの形。
  //   運転席より先に描いて、運転席の下のはしの線を本体でかくす（運転席のあと、本体を描く）
  var LOADER_BODY = "M 15 158 L 15 130 Q 15 118 27 118 L 110 118 L 110 125 L 152 125 L 152 128 L 195 128 " +
    "Q 205 128 205 138 L 205 160 Q 205 170 195 170 L 27 170 Q 15 170 15 158 Z";
  // バケット（付け根が (0, 0)。口は前（右）向きで、ななめ。下のはしは まるく、とがらせない）
  var LOADER_BUCKET = "M -8 -6 Q -9 -12 -3 -14 L 11 -23 Q 16 -26 18 -21 L 33 38 Q 36 46 28 46 L 2 46 " +
    "Q -6 46 -8 38 Q -4 16 -8 -6 Z";
  add({
    id: "loader",
    name: "ほいーるろーだー",
    color: "orange",
    width: 300,
    tip: { x: 120, y: 41 },   // 運転席の屋根の上（横幅の 40%）。うでの上にはかからない
    workTime: 700,
    draw: function () {
      var o = ORANGE;
      return shadow(138, 128) +
        // 運転席（高い。窓2枚、屋根は少しはみ出す。中の人は描かない）。下のはしは、あとで描く本体でかくれる
        part("cab",
          '<path d="M 88 128 L 88 56 Q 88 47 97 47 L 143 47 Q 152 47 152 56 L 152 128 Z" fill="' + o.main + '" stroke="none"/>' +
          '<rect x="146" y="56" width="5" height="62" rx="2" fill="' + o.shade + '" stroke="none"/>' +
          '<path d="M 88 128 L 88 56 Q 88 47 97 47 L 143 47 Q 152 47 152 56 L 152 128 Z" fill="none"/>' +
          '<rect x="95" y="57" width="39" height="37" rx="5" fill="#bfe4f5" stroke-width="2.5"/>' +
          '<rect x="138" y="59" width="9" height="33" rx="3.5" fill="#bfe4f5" stroke-width="2.5"/>' +
          '<g fill="none" stroke="#ffffff" stroke-width="4" opacity="0.7">' +
            '<path d="M 101 88 L 111 64"/><path d="M 112 88 L 122 64"/>' +
          '</g>' +
          '<rect x="96" y="104" width="13" height="4" rx="2" fill="' + LINE + '" stroke="none"/>' +
          '<rect x="82" y="43" width="76" height="12" rx="6" fill="' + o.main + '"/>' +
          '<path d="M 90 48 L 150 48" fill="none" stroke="' + o.light + '" stroke-width="3"/>') +
        // 本体：短い煙突（煙は出さない）と、タイヤのあいだの下の枠（灰）を先に描き、そのあと本体
        part("body",
          '<rect x="30" y="98" width="9" height="22" rx="2.5" fill="#4a4a4a"/>' +
          '<rect x="28" y="94" width="13" height="7" rx="3.5" fill="#4a4a4a"/>' +
          '<rect x="104" y="160" width="68" height="22" rx="6" fill="#8a8f96"/>' +
          '<path d="' + LOADER_BODY + '" fill="' + o.main + '" stroke="none"/>' +
          '<rect x="24" y="122" width="78" height="5" rx="2.5" fill="' + o.light + '" stroke="none"/>' +
          '<rect x="24" y="161" width="176" height="6" rx="3" fill="' + o.shade + '" stroke="none"/>' +
          '<path d="' + LOADER_BODY + '" fill="none"/>' +
          '<g fill="none" stroke-width="3">' +
            '<path d="M 24 136 L 46 136"/><path d="M 24 144 L 46 144"/><path d="M 24 152 L 46 152"/>' +
          '</g>') +
        lights(190, 148, 12, 136) +
        // タイヤ（トラクターと同じ、でこぼこの太いタイヤ。同じ大きさ。うしろ → 前の順）
        tractorTire(75, 185, 30, 6, 16, 14) + tractorTire(195, 185, 30, 6, 16, 14) +
        // うでとバケット（いちばん手前）。うでの付け根 (140, 102) が (0, 0)。
        // うでは (0, 0) から (88, 53) へまっすぐ。バケットの付け根 (88, 53) へ translate した中で、バケットを (0, 0) 中心に回す
        part("bucket",
          '<g transform="translate(140 102)"><g class="loader-lift">' +
            '<path d="M 0 0 L 82.2 49.5" fill="none" stroke-width="18"/>' +
            '<path d="M 0 0 L 82.2 49.5" fill="none" stroke="' + o.main + '" stroke-width="12"/>' +
            '<path d="M 12 3.5 L 72 39" fill="none" stroke="' + o.light + '" stroke-width="3"/>' +
            '<path d="M 12 11 L 72 47.4" fill="none" stroke="' + o.shade + '" stroke-width="3"/>' +
            '<circle r="7" fill="#c8ccd0" stroke-width="2.5"/>' +
            '<g transform="translate(82.2 49.5)"><g class="loader-curl">' +
              '<path d="' + LOADER_BUCKET + '" fill="' + o.main + '" stroke="none"/>' +
              '<path d="M 12 -10 L 26 36" fill="none" stroke="' + o.shade + '" stroke-width="4"/>' +
              '<path d="M -2 -6 Q 0 20 -1 36" fill="none" stroke="' + o.light + '" stroke-width="3"/>' +
              // 刃先の銀の帯（丸い帯）
              '<path d="M 4 41 L 29 41" fill="none" stroke="#c8ccd0" stroke-width="6"/>' +
              '<path d="' + LOADER_BUCKET + '" fill="none"/>' +
              '<circle r="6" fill="#c8ccd0" stroke-width="2.5"/>' +
            '</g></g>' +
          '</g></g>');
    },
    css:
      ".kuruma-car .loader-lift, .kuruma-car .loader-curl { transform-origin: 0 0; }\n" +
      ".kc-loader.kw-on .loader-lift { animation: kuruma-loader-lift 0.7s ease-in-out; }\n" +
      ".kc-loader.kw-on .loader-curl { animation: kuruma-loader-curl 0.7s ease-in-out; }\n" +
      /* うでが 55度 上がる（先が上がる向き＝左回り）。バケットは、うでが上がりきるころから 25度 かたむく */
      "@keyframes kuruma-loader-lift { 0% { transform: rotate(0deg); } 35%, 60% { transform: rotate(-55deg); }" +
      " 100% { transform: rotate(0deg); } }\n" +
      "@keyframes kuruma-loader-curl { 0%, 25% { transform: rotate(0deg); } 45%, 60% { transform: rotate(-25deg); }" +
      " 100% { transform: rotate(0deg); } }\n",
    // 「ゴゴゴ・ザクッ・ゴトン」：重いエンジンの音（rumble 80Hz、1秒に 14回のゆれ）に、すくう「ザクッ」と、
    //   もちあげ終わりの小さな「ゴトン」。クレーンしゃの「ウィーン」のような、上がっていく音は使わない。0.75秒
    //   測った結果（0.54・0.14・0.2 のとき）：ピーク 1.111、250Hz より下を削ったもの RMS 0.904、3回連打 0.370。
    //   ピークが 1.1 をこえたので、全体を 0.95倍にした。測った結果：ピーク 1.056、RMS 0.959、削ったもの RMS 0.858
    sound: function () {
      var S = Kuruma.sound;
      if (!S) return;
      var ctx = S.beginSound(0.75, false);
      if (!ctx) return;
      var t = ctx.currentTime;
      S.rumble(ctx, 80, 78, t, 0.75, 0.513, 900, 14, 0.2, 0.7);   // ゴゴゴ（重いエンジン）
      S.noise(ctx, t + 0.1, 0.12, 0.133, 900, 0.3);                // ザクッ（すくう）
      S.tone(ctx, "sine", 110, 80, t + 0.55, 0.12, 0.19);          // ゴトン（もちあげ終わり）
    }
  });

  // =====================================================
  // 20. フォークリフト（forklift、横 260）図鑑のアップデート2
  //    小さな車体。うしろ（左）は、平らな上面の まるい角の箱（おもり。頭のように丸く見えないよう、
  //    車体とひと続きの形）。まんなかに、柱で支えた屋根と、いすの背もたれ・ハンドル（人は描かない）。
  //    前（右）に、たてのマスト（2本の柱が重なって見える）と、L字のつめ。つめの上に木のパレットを1枚（荷物の箱はなし）。
  //    前のタイヤが大きく（半径 24）、うしろのタイヤが小さい（半径 19）。水色1色（屋根・柱・マスト・つめは灰）
  //    会社名・マーク・黄と黒のしま・屋根の上の回転灯は描かない
  //    仕事（0.7秒）：つめとパレット（fork の部品ぜんぶ）が 60px 上がって、下がる。マストは動かない
  //    いちばん動いたとき：うしろの板の上のはし y 140 − 60 ＝ 80（マストの上のはし y 52 より下）、
  //      つめ y 196〜203 → 136〜143、パレットの上のはし y 185 → 125、右のはし x 252（線をふくめて 253.5。枠は x 255 まで）。
  //      つめはマストの前（x 210 より右）を上下するだけ。どれも枠の中
  // =====================================================
  // 本体：おもり（x 15〜86、上面 y 122 で平ら、角はまるい）→ いすの床（y 150）→ 前のカバー（y 134）のひと続きの形
  var FORKLIFT_BODY = "M 15 183 L 15 132 Q 15 122 25 122 L 76 122 Q 86 122 86 132 L 86 142 Q 86 150 94 150 " +
    "L 150 150 Q 158 150 161 144 L 166 138 Q 169 134 176 134 L 186 134 Q 196 134 196 144 L 196 183 " +
    "Q 196 195 184 195 L 27 195 Q 15 195 15 183 Z";
  add({
    id: "forklift",
    name: "ふぉーくりふと",
    color: "sky",
    width: 260,
    tip: { x: 120, y: 54 },   // 屋根の上（横幅の 46%）
    workTime: 700,
    draw: function () {
      var s = SKY;
      return shadow(133, 122) +
        // 屋根・柱2本・いすの背もたれ・ハンドル。本体より先に描いて、柱・いすの下のはしを本体でかくす
        part("cab",
          '<path d="M 81 64 L 81 138" fill="none" stroke-width="12"/>' +
          '<path d="M 81 64 L 81 138" fill="none" stroke="#8a8f96" stroke-width="6"/>' +
          '<path d="M 180 64 L 188 142" fill="none" stroke-width="12"/>' +
          '<path d="M 180 64 L 188 142" fill="none" stroke="#8a8f96" stroke-width="6"/>' +
          // いす（背もたれと、すわるところ。こい灰）
          '<rect x="98" y="96" width="12" height="56" rx="6" fill="#6e737a"/>' +
          '<rect x="98" y="136" width="40" height="14" rx="5" fill="#6e737a"/>' +
          // ハンドル（細い柱と、ななめの輪）
          '<path d="M 154 150 L 146 120" fill="none" stroke-width="8"/>' +
          '<path d="M 154 150 L 146 120" fill="none" stroke="#6e737a" stroke-width="4"/>' +
          '<ellipse cx="144" cy="116" rx="11" ry="4" transform="rotate(-28 144 116)" fill="#8a8f96" stroke-width="2.5"/>' +
          // 屋根
          '<rect x="70" y="58" width="120" height="9" rx="4.5" fill="#6e737a"/>' +
          '<path d="M 77 62 L 183 62" fill="none" stroke="#8a8f96" stroke-width="2.5"/>') +
        part("body",
          '<path d="' + FORKLIFT_BODY + '" fill="' + s.main + '" stroke="none"/>' +
          '<rect x="23" y="126" width="56" height="4" rx="2" fill="' + s.light + '" stroke="none"/>' +
          '<rect x="22" y="185" width="168" height="5" rx="2.5" fill="' + s.shade + '" stroke="none"/>' +
          '<path d="' + FORKLIFT_BODY + '" fill="none"/>') +
        // マスト（動かない。2本の柱が重なって見える形。まんなかに線1本）
        part("mast",
          '<rect x="196" y="52" width="14" height="148" rx="4" fill="#8a8f96" stroke="none"/>' +
          '<rect x="198.5" y="57" width="3" height="138" rx="1.5" fill="#aab0b6" stroke="none"/>' +
          '<rect x="205" y="57" width="3.5" height="138" rx="1.5" fill="#6e737a" stroke="none"/>' +
          '<rect x="196" y="52" width="14" height="148" rx="4" fill="none"/>' +
          '<path d="M 203 56 L 203 196" fill="none" stroke-width="2"/>') +
        // つめ（L字）とパレット。.fork-lift ごと、まっすぐ上下に動く（回さないので、中心の決めごとは要らない）
        part("fork",
          '<g class="fork-lift">' +
            '<rect x="210" y="140" width="8" height="60" rx="3" fill="#6e737a"/>' +
            '<rect x="210" y="196" width="42" height="7" rx="3.5" fill="#8a8f96"/>' +
            // パレット：上の板と、あいだの3つの足（足のあいだの すき間が2つ）
            '<rect x="217" y="191" width="7" height="5" fill="#a97c4f" stroke-width="2"/>' +
            '<rect x="231" y="191" width="7" height="5" fill="#a97c4f" stroke-width="2"/>' +
            '<rect x="245" y="191" width="7" height="5" fill="#a97c4f" stroke-width="2"/>' +
            '<rect x="216" y="185" width="36" height="6" rx="2" fill="#c89a6a" stroke-width="2"/>' +
          '</g>') +
        lights(188, 146, 12, 150) +
        tire(65, 19) + tire(180, 24);
    },
    css:
      ".kuruma-car .fork-lift { transform-origin: 0 0; }\n" +
      ".kc-forklift.kw-on .fork-lift { animation: kuruma-forklift-lift 0.7s ease-in-out; }\n" +
      "@keyframes kuruma-forklift-lift { 0% { transform: translateY(0); } 35%, 60% { transform: translateY(-60px); }" +
      " 100% { transform: translateY(0); } }\n",
    // 「ウィーン・コトン」：電気のモーターの音（triangle 200 → 300 → 200Hz、1500Hz でやわらかく）に、
    //   低い「からだ」の音（sine 110Hz、小さめ）と、上がりきったところの小さな「コトン」。0.7秒
    //   クレーンしゃ（180→260Hz の上がるだけ）、パトカー（450〜850Hz）と聞き分けられるかは、聞きくらべで確かめる。
    //   測った結果（0.27・0.09・0.07・0.12・0.05 のとき）：ピーク 0.959、250Hz より下を削ったもの RMS 1.492（大きすぎ）。
    //   聞きくらべのページの提案（×0.636）にしたがい、全体を 0.64倍にした。測った結果：ピーク 0.616、RMS 0.651、削ったもの RMS 0.961
    sound: function () {
      var S = Kuruma.sound;
      if (!S) return;
      var ctx = S.beginSound(0.7, false);
      if (!ctx) return;
      var t = ctx.currentTime;
      S.glide(ctx, "triangle", [200, 300, 200], t, 0.65, 0.173, 1500, 0.05, 0.7);  // ウィーン（モーター）
      S.glide(ctx, "sine", [200, 300, 200], t, 0.65, 0.058, 0, 0.05, 0.7);         // ウィーン（まるみ）
      S.tone(ctx, "sine", 110, 105, t, 0.65, 0.045, 0, 0.7);                        // からだの低い音（小さめ）
      S.tone(ctx, "sine", 140, 100, t + 0.35, 0.12, 0.077);                         // コトン
      S.noise(ctx, t + 0.35, 0.05, 0.032, 1200);                                    // コトン（スマホでも聞こえるように、ごく小さく）
    }
  });

  // =====================================================
  // 21. ウイングトラック（wingtruck、横 310）図鑑のアップデート2
  //    右にピンクの運転席、うしろに大きな四角い荷物の箱。箱の横の板（パネル）が、上のはしをちょうつがいにして、
  //    つばさのように上へひらき、中のうすい灰色と茶色の荷物の箱3つが見える。ピンク1色。タイヤ3つ
  //    会社名・電話番号・ロゴ・動物のマーク・色の帯は描かない（文字もなし）
  //    仕事（0.9秒）：横の板1枚（折りたたまない）が、上のはしのちょうつがい（y 74）を中心に、直角をこえるまで ひらく。
  //      板のローカル座標（u ＝ x、d ＝ ちょうつがいから下へ 0〜86）を、斜めの投影で動かす：
  //        x' ＝ u ＋ k·sinθ × d、y' ＝ (cosθ − m·sinθ) × d（k ＝ 0.25、m ＝ 0.35。θ：ぶら下がり 0度、水平 90度、上向き 105度）
  //        ＝ CSS の matrix(1, 0, k·sinθ, cosθ − m·sinθ, 0, 0)。θ 0・30・60・90・105度 を 0・15・30・45・55% に置く。
  //      ひらいて止まる（55〜70%。中の荷物の箱3つが見える）→ 逆にたどって戻る（100%）。
  //      90度をこえたころから、板の内がわ（うすいピンク。.wing-back）が見える（ふだんは opacity 0）
  //    いちばん動いたとき（θ 105度：c ＝ 0.2415、dd ＝ −0.597）の板の4つの角（u, d）→ 場面の (x, y ＝ 74 ＋ y')：
  //      (22, 0) → (22, 74)、(216, 0) → (216, 74)、(22, 86) → (22 ＋ 20.8, 74 − 51.3) ＝ (42.8, 22.7)、
  //      (216, 86) → (236.8, 22.7)。上のはし y 22.7（線をふくめて 21.2）で枠の上 y 0 の中、右のはし x 236.8 で 310 の中。
  //      90度のとき：上のはし y 43.9。どの時点も、y 21 より上、x 20 より左、x 238 より右には出ない
  // =====================================================
  add({
    id: "wingtruck",
    name: "ういんぐとらっく",
    color: "pink",
    width: 310,
    // 箱の上（横幅の 37%）。ひらいた板が出る場所だが、指マークは仕事の前に消えるので、ふだんの箱の上に置く
    tip: { x: 115, y: 66 },
    workTime: 900,
    draw: function () {
      var p = PINK;
      // 荷物の箱3つ（x 30・90・150。それぞれ 横 52 × 縦 38。ふた用の小さなテープの帯つき。文字・マークなし）
      var boxes = "";
      for (var i = 0; i < 3; i++) {
        var bx = 30 + i * 60;
        boxes += '<rect x="' + bx + '" y="122" width="52" height="38" rx="3" fill="#c89a6a" stroke-width="2.5"/>' +
          '<rect x="' + (bx + 4) + '" y="125" width="44" height="3" rx="1.5" fill="#dcb386" stroke="none"/>' +
          '<rect x="' + (bx + 22) + '" y="122" width="8" height="12" fill="#a87a4a" stroke-width="2"/>';
      }
      return shadow(160, 148) +
        chassis(15, 297) +
        // 荷物の箱：外がわ（ピンク）→ 中（うすい灰）→ 中の荷物。ふだんは、横の板（panel）がふさいでいる
        part("cargo",
          '<rect x="18" y="70" width="202" height="98" rx="8" fill="' + p.main + '" stroke="none"/>' +
          '<rect x="24" y="162" width="190" height="5" rx="2.5" fill="' + p.shade + '" stroke="none"/>' +
          '<rect x="18" y="70" width="202" height="98" rx="8" fill="none"/>' +
          '<rect x="22" y="74" width="194" height="86" rx="3" fill="#dfe3e8" stroke-width="2"/>' +
          '<rect x="24" y="76" width="190" height="8" fill="#c6ccd3" stroke="none"/>' +
          '<rect x="24" y="76" width="9" height="82" fill="#cdd3da" stroke="none"/>' +
          boxes) +
        // 横の板（閉じた形）と、ひらいた板（Z字に折りたたまれながらひらく形）。(0, 74) が (0, 0)＝ちょうつがい
        //   横の板1枚（.wing-panel）。ちょうつがい（上のはし y 74）が (0, 0)。板のローカル座標は
        //   u ＝ x（22〜216）、d ＝ 下へ 0〜86。ふだんは、今までの閉じた横の板と同じ形（x 22〜216・y 74〜160）
        part("panel",
          '<g transform="translate(0 74)">' +
            '<g class="wing-panel">' +
              '<rect x="22" y="0" width="194" height="86" rx="4" fill="' + p.main + '"/>' +
              '<rect x="28" y="76" width="182" height="5" rx="2.5" fill="' + p.shade + '" stroke="none"/>' +
              '<path d="M 30 14 L 208 14" fill="none" stroke="' + p.light + '" stroke-width="4"/>' +
              '<g fill="none" stroke-width="2">' +
                '<path d="M 70.5 24 L 70.5 70"/><path d="M 119 24 L 119 70"/><path d="M 167.5 24 L 167.5 70"/>' +
              '</g>' +
              // 板の内がわ（ひらいたとき見える うすいピンク。ふだんは opacity 0）
              '<g class="wing-back">' +
                '<rect x="22" y="0" width="194" height="86" rx="4" fill="' + p.light + '"/>' +
                '<path d="M 30 72 L 208 72" fill="none" stroke="#ffffff" stroke-width="3" opacity="0.5"/>' +
                '<rect x="28" y="6" width="182" height="5" rx="2.5" fill="' + p.main + '" stroke="none"/>' +
              '</g>' +
            '</g>' +
          '</g>' +
          // ちょうつがい（2つ。動かない）
          '<rect x="40" y="68" width="16" height="9" rx="3" fill="#c8ccd0" stroke-width="2.5"/>' +
          '<rect x="182" y="68" width="16" height="9" rx="3" fill="#c8ccd0" stroke-width="2.5"/>') +
        cab(225, 300, 95, 195, p) +
        lights(295, 161, 20, 170) +
        tire(60) + tire(140) + tire(250);
    },
    css:
      ".kuruma-car .wing-panel { transform-origin: 0 0; }\n" +
      /* 板の内がわは、ふだんは見えない（opacity 0） */
      ".kuruma-car .wing-back { opacity: 0; }\n" +
      ".kc-wingtruck.kw-on .wing-panel { animation: kuruma-wingtruck-open 0.9s ease-in-out; }\n" +
      ".kc-wingtruck.kw-on .wing-back { animation: kuruma-wingtruck-back 0.9s ease-in-out; }\n" +
      /* θ（ぶら下がり 0度 → 水平 90度 → 上向き 105度）の5点。matrix(1, 0, 0.25 × sinθ, cosθ − 0.35 × sinθ, 0, 0)
         θ 0度 (0, 1)・30度 (0.125, 0.691)・60度 (0.2165, 0.197)・90度 (0.25, −0.35)・105度 (0.2415, −0.597) */
      "@keyframes kuruma-wingtruck-open { 0% { transform: matrix(1, 0, 0, 1, 0, 0); }" +
      " 15% { transform: matrix(1, 0, 0.125, 0.691, 0, 0); } 30% { transform: matrix(1, 0, 0.2165, 0.197, 0, 0); }" +
      " 45% { transform: matrix(1, 0, 0.25, -0.35, 0, 0); } 55%, 70% { transform: matrix(1, 0, 0.2415, -0.597, 0, 0); }" +
      " 100% { transform: matrix(1, 0, 0, 1, 0, 0); } }\n" +
      /* 90度をこえて（35〜45%）から、内がわのうすい色が見える */
      "@keyframes kuruma-wingtruck-back { 0%, 35% { opacity: 0; } 45%, 70% { opacity: 1; } 85%, 100% { opacity: 0; } }\n",
    // 「ウィーン・パタン」：トラックの低い音（sawtooth 95Hz、800Hz でやわらかく）に、小さなモーターの音（triangle 140 → 170Hz）と、
    //   閉じる「パタン」（0.55秒に 低い sine ＋ 500Hz のごく小さな にごり）。タクシーの「パタン」と近いので、
    //   聞きくらべで確かめる（近すぎたら高さを変える）。0.7秒
    //   測った結果（0.44・0.1・0.13・0.1 のとき）：ピーク 1.057、250Hz より下を削ったもの RMS 0.961、3回連打 0.513。目安の中なので、そのまま
    sound: function () {
      var S = Kuruma.sound;
      if (!S) return;
      var ctx = S.beginSound(0.7, false);
      if (!ctx) return;
      var t = ctx.currentTime;
      S.tone(ctx, "sawtooth", 95, 90, t, 0.7, 0.44, 800, 0.7);       // トラックの低い音
      S.tone(ctx, "triangle", 140, 170, t + 0.05, 0.45, 0.1, 1200);   // ウィーン（小さなモーター）
      S.tone(ctx, "sine", 120, 85, t + 0.55, 0.12, 0.13);             // パ（低くまるい）
      S.noise(ctx, t + 0.55, 0.08, 0.1, 500);                         // タン（小さく まるく）
    }
  });

  // =====================================================
  // 22. カーキャリアー（carrier、横 310）図鑑のアップデート2
  //    右にきみどりの運転席、うしろに2階建ての灰色の骨組みの台。上の台に小さなくるま2台、下の台に2台（合わせて4台）。
  //    上の台のうしろのはしは、のびながら地面までかたむく坂の板（2段）。のせたくるまは、このゲーム集だけの まるい形
  //    （実在の車種に似せない。文字・ロゴ・ナンバーなし）。のせたくるまの小さな車輪は tire の部品にしない（ただの circle）
  //    全体の大きさ：くるま全体（影・車体・台・くるま・坂・運転席・タイヤ）を、地面 y 215 を基準に 0.7倍に縮め、右へ 92 寄せた
  //      （<g transform="translate(92 215) scale(0.7) translate(0 -215)">。場面の x ＝ 92 ＋ 0.7 × 図鑑の x、
  //      場面の y ＝ 215 ＋ 0.7 × (図鑑の y − 215)）。うしろに、坂の ための場所があく。以下の座標は、縮める前（図鑑の座標）
  //    仕事（1.0秒）：坂の板（.ramp-tilt。付け根 (11, 96)＝上の台のうしろのはし が (0, 0)）は、ふだん、まっすぐ下へ
  //      ぶら下がって、車体のうしろの面に沿っている（x 7〜15、y 96〜213。厚さ 8）。動くときは、うしろ（左）へ持ち上がりながら
  //      （まっすぐ下から 48度 ＝ 水平から下へ 42度 まで）、中の板（.ramp-ext）が のび（入れ子のように。テレスコープ）、
  //      先は ずっと地面（y 213 ＝ 地面 215 のすぐ上）に ついたまま、地面を うしろへ すべって出る。少し止まって、逆にたどって戻る。
  //      のせたくるま・台は動かない
  //    計算：まっすぐ下からの角度を φ とすると、先が地面についている条件は、板の長さ L(φ) ＝ 117 ÷ cosφ（117 は付け根 y 96 から y 213 まで）。
  //      のび e ＝ L − 117：φ 0°・8°・16°・24°・32°・40°・48° で、e ＝ 0・1.15・4.7・11.1・21.0・35.7・57.9（L ＝ 117〜174.9）。
  //      .ramp-tilt は rotate(−(90 − φ)度)、.ramp-ext は translateX(−e)。この7点を、0・10・20・30・40・50・60% に置く
  //      （点のあいだは まっすぐつなぐ「linear」。先の高さのずれは 1.7 以下、場面では 1.2 以下）。60〜75% で止まり、
  //      75〜100% で同じ7点を逆にたどる
  //    元の板（横 117 × 縦 8）と、その中にかくれる中の板（横 117）。のびの最大 57.9 のとき、2つが 59 かさなる
  //    いちばん動いたとき（φ 48°、L ＝ 174.9）：先の中心 ＝ (11 − L × sin48°, 96 + L × cos48°) ＝ (11 − 130.0, 96 + 117.0) ＝ (−119.0, 213.0)。
  //      先の2つの角（板に直角に ±4）は x ±2.7、y ±3.0。左のはしは −119.0 − 2.7 ＝ −121.7（線をふくめて −123.2）。
  //      場面の x では 92 ＋ 0.7 × (−123.2) ＝ 5.8 で、枠の左 x 0 をこえない（3 以上）。場面の y では 215 ＋ 0.7 × (213 − 215) ＝ 213.6
  //    車体との すき間：板の右のふちは x ＝ 11 ＋ 4 × cosφ ≦ 15（φ 0° のとき 15）。車体のうしろのはしは x 15 なので、板は車体より
  //      左（外がわ）を通り、重ならない。下の台（x 18〜）・タイヤ（x 38〜）・のせたくるま（x 62〜）にも当たらない
  //    右はし：後ろのバンパー x 306（線をふくめて 307.5）→ 場面の x 92 ＋ 0.7 × 307.5 ＝ 307.3（310 の中）
  // =====================================================
  // のせる小さなくるま（まるい箱に まるい屋根。横 60 × 縦 28。左上が (0, 0)）。車輪は半径 7 の ただの circle
  function carrierMiniCar(x, y, color) {
    return '<g transform="translate(' + x + ' ' + y + ')">' +
      '<path d="M 3 24 L 3 17 Q 3 11 9 11 L 14 11 Q 18 0 30 0 L 38 0 Q 46 0 50 11 L 54 11 Q 58 11 58 17 L 58 24 ' +
        'Q 58 27 55 27 L 6 27 Q 3 27 3 24 Z" fill="' + color + '" stroke-width="2.5"/>' +
      '<path d="M 18 11 Q 21 4 30 4 L 38 4 Q 43 4 46 11 Z" fill="#bfe4f5" stroke-width="2"/>' +
      '<circle cx="15" cy="21" r="7" fill="#4a4a4a" stroke-width="2"/><circle cx="15" cy="21" r="3" fill="#c8ccd0" stroke="none"/>' +
      '<circle cx="45" cy="21" r="7" fill="#4a4a4a" stroke-width="2"/><circle cx="45" cy="21" r="3" fill="#c8ccd0" stroke="none"/>' +
      '</g>';
  }
  add({
    id: "carrier",
    name: "かーきゃりあー",
    color: "lime",
    width: 310,
    // 上の台の2台のくるまのあいだの上。図鑑の (134, 60) → 縮めたあとの場面の x 92 ＋ 0.7 × 134 ＝ 185.8、
    // y 215 ＋ 0.7 × (60 − 215) ＝ 106.5（横幅の 60%。くるまの屋根の上のはし 図鑑の y 64 → 109.7 のすぐ上。上の台は動かない）
    tip: { x: 186, y: 107 },
    workTime: 1000,
    draw: function () {
      var p = LIME;
      return '<g transform="translate(92 215) scale(0.7) translate(0 -215)">' +
        shadow(160, 148) +
        chassis(15, 297) +
        // 下の台・柱3本（x 14・130・218 から 8）・下のくるま2台（x 62〜122・146〜206。動かない）
        part("body",
          '<rect x="60" y="159" width="20" height="9" fill="#6e737a"/><rect x="170" y="159" width="20" height="9" fill="#6e737a"/>' +
          '<rect x="15" y="100" width="8" height="52" rx="2" fill="#8a8f96"/>' +
          '<rect x="130" y="100" width="8" height="52" rx="2" fill="#8a8f96"/>' +
          '<rect x="218" y="100" width="8" height="52" rx="2" fill="#8a8f96"/>' +
          carrierMiniCar(62, 122, "#ffd0b0") + carrierMiniCar(146, 122, "#cfe6f7") +
          '<rect x="18" y="150" width="208" height="10" rx="3" fill="#8a8f96"/>' +
          '<path d="M 24 153 L 220 153" fill="none" stroke="#aab0b6" stroke-width="2.5"/>') +
        // 上の台（x 15〜226。うしろのはしは車体のうしろのはしとそろう）と、のせた くるま2台（x 62〜122・146〜206）
        part("deck",
          '<rect x="11" y="92" width="215" height="8" rx="3" fill="#8a8f96"/>' +
          '<path d="M 21 95 L 220 95" fill="none" stroke="#aab0b6" stroke-width="2.5"/>' +
          carrierMiniCar(62, 64, "#fff0b3") + carrierMiniCar(146, 64, "#bfeccf")) +
        // 坂の板（2段）：付け根 (11, 96)（上の台のうしろのはし）が (0, 0)。板は付け根から左向き（−x）に描き、
        // ふだんは .ramp-tilt が rotate(−90度) で まっすぐ下を向く。元の板は長さ 117（地面の少し上まで）、厚さ 8。
        // 中の板（先に描いて、元の板の下にかくす。長さ 117）は、のびるとき .ramp-ext で −x 向きに 最大 57.9 出てくる
        part("ramp",
          '<g transform="translate(11 96)"><g class="ramp-tilt">' +
            '<g class="ramp-ext">' +
              '<rect x="-117" y="-3" width="117" height="6" rx="3" fill="#aab0b6"/>' +
              '<path d="M -10 -2 L -10 2 M -30 -2 L -30 2 M -50 -2 L -50 2 M -70 -2 L -70 2 M -90 -2 L -90 2 M -110 -2 L -110 2" fill="none" stroke="#6e737a" stroke-width="2"/>' +
            '</g>' +
            '<rect x="-117" y="-4" width="117" height="8" rx="3" fill="#8a8f96"/>' +
            '<path d="M -100 -3 L -100 3 M -80 -3 L -80 3 M -60 -3 L -60 3 M -40 -3 L -40 3 M -20 -3 L -20 3" fill="none" stroke="#6e737a" stroke-width="2"/>' +
            '<circle r="4" fill="#c8ccd0" stroke-width="2"/>' +
          '</g></g>') +
        cab(230, 302, 95, 195, p) +
        lights(297, 161, 20, 170) +
        tire(60) + tire(140) + tire(255) +
        '</g>';
    },
    css:
      (function () {
        // 先が地面についたまま すべる7点（コメントの計算）。まっすぐ下から φ ＝ 0・8・16・24・32・40・48度
        var ROT = [-90, -82, -74, -66, -58, -50, -42];        // .ramp-tilt の rotate（度）＝ −(90 − φ)
        var EXT = [0, -1.15, -4.7, -11.1, -21, -35.7, -57.9]; // .ramp-ext の translateX（−e）
        var tilt = "", ext = "", i, p;
        for (i = 0; i < 7; i++) {            // ひらく：0・10・…・60%
          p = i * 10;
          tilt += p + "% { transform: rotate(" + ROT[i] + "deg); } ";
          ext += p + "% { transform: translateX(" + EXT[i] + "px); } ";
        }
        for (i = 6; i >= 0; i--) {           // 60〜75% は止まる。75〜100% で、同じ7点を逆にたどる
          p = (75 + (6 - i) * 25 / 6).toFixed(2);
          tilt += p + "% { transform: rotate(" + ROT[i] + "deg); } ";
          ext += p + "% { transform: translateX(" + EXT[i] + "px); } ";
        }
        return ".kuruma-car .ramp-tilt, .kuruma-car .ramp-ext { transform-origin: 0 0; }\n" +
          /* ふだんは、板がまっすぐ下へぶら下がる（局所の −x 向きに描いた板を −90度） */
          ".kuruma-car .ramp-tilt { transform: rotate(-90deg); }\n" +
          ".kc-carrier.kw-on .ramp-tilt { animation: kuruma-carrier-ramp 1s linear; }\n" +
          ".kc-carrier.kw-on .ramp-ext { animation: kuruma-carrier-ext 1s linear; }\n" +
          "@keyframes kuruma-carrier-ramp { " + tilt + "}\n" +
          "@keyframes kuruma-carrier-ext { " + ext + "}\n";
      })(),
    // 「ウゥーン・ガタン」：下がっていく機械の音（sawtooth 130 → 95Hz、900Hz でやわらかく）に、
    //   おりきったところで「ガタン」（noise 700Hz ＋ 低い sine）。つぶの音は入れない（レッカーしゃの「カラカラ」と聞き分ける）。0.7秒
    //   測った結果（0.45・0.12・0.15 のとき）：ピーク 0.911、250Hz より下を削ったもの RMS 1.033、3回連打 0.497。目安の中なので、そのまま
    sound: function () {
      var S = Kuruma.sound;
      if (!S) return;
      var ctx = S.beginSound(0.7, false);
      if (!ctx) return;
      var t = ctx.currentTime;
      S.tone(ctx, "sawtooth", 130, 95, t, 0.6, 0.45, 900, 0.7);    // ウゥーン
      S.noise(ctx, t + 0.5, 0.07, 0.12, 700);                       // ガ
      S.tone(ctx, "sine", 110, 80, t + 0.5, 0.12, 0.15);            // タン
    }
  });

  // =====================================================
  // 23. ゆうびんしゃ（mail、横 280）図鑑のアップデート2
  //    屋根の平らな箱型の小さなくるま（バン）。前は ななめの窓と短いボンネット。横に すべってひらくドア。
  //    中に白いふうとう（うすい茶の V のふただけ）。やさしい赤1色。
  //    〒・文字・鳥やラッパのマーク・白い帯・切手は描かない。窓の中は空っぽ（人・影なし）
  //    仕事（0.7秒）：ドア（.door-slide）が左へ 54px すべって ひらき（0〜35%）、ふうとう（.letter-hop）が 18px 上がって戻り
  //      （35〜65%）、ドアが戻る（65〜100%）。描く順は 車体 → 窓 → ふうとう → ドア
  //    いちばん動いたとき：ドアは x 110〜170 → 56〜116（車体 x 15〜262 の中）、ふうとうは y 120〜140 → 102〜122（あなの中）。枠の中
  // =====================================================
  var MAIL_BODY = "M 15 185 L 15 82 Q 15 72 25 72 L 188 72 Q 194 72 198 77 L 246 128 Q 252 130 258 131 " +
    "Q 262 134 262 142 L 262 185 Q 262 195 252 195 L 25 195 Q 15 195 15 185 Z";
  // ふうとう1つ（左上 (x, y)、横 w × 縦 h。うすい茶の V のふただけ。切手・文字・赤い線なし）
  function mailLetter(x, y, w, h) {
    return '<rect x="' + x + '" y="' + y + '" width="' + w + '" height="' + h + '" fill="#ffffff" stroke-width="2"/>' +
      '<path d="M ' + x + ' ' + y + ' L ' + (x + w / 2) + ' ' + (y + h * 0.6) + ' L ' + (x + w) + ' ' + y +
      '" fill="none" stroke="#b8946a" stroke-width="2"/>';
  }
  add({
    id: "mail",
    name: "ゆうびんしゃ",
    color: "red",
    width: 280,
    tip: { x: 110, y: 68 },   // 屋根の上（横幅の 39%）
    workTime: 700,
    draw: function () {
      var r = SOFT_RED;
      return shadow(140, 128) +
        part("body",
          '<path d="' + MAIL_BODY + '" fill="' + r.main + '" stroke="none"/>' +
          '<path d="M 24 77 L 184 77" fill="none" stroke="' + r.light + '" stroke-width="4"/>' +
          '<rect x="22" y="184" width="232" height="6" rx="3" fill="' + r.shade + '" stroke="none"/>' +
          '<path d="' + MAIL_BODY + '" fill="none"/>' +
          // ドアのうしろ（車体の中）：うすい灰の中と、たな、たなに重ねたふうとう
          '<rect x="110" y="90" width="60" height="95" rx="3" fill="#dfe3e8" stroke-width="2"/>' +
          '<path d="M 112 142 L 168 142" fill="none" stroke="#b8bec6" stroke-width="2"/>' +
          mailLetter(116, 150, 24, 18) + mailLetter(142, 150, 24, 18) +
          // 車体のうしろ（左）に、小さな ふうとうの絵（横 28 × 縦 20。x 22〜50）。ドアはひらいても x 56 までなので、かくれない。
          // 白に うすい茶の V の線だけ（〒・切手・文字・赤いわく線なし）
          mailLetter(22, 112, 28, 20) +
          // 運転席の横のドアの取っ手と、前のバンパー
          '<rect x="186" y="150" width="12" height="4" rx="2" fill="' + LINE + '" stroke="none"/>' +
          '<rect x="252" y="178" width="14" height="11" rx="4" fill="#c8ccd0"/>') +
        // 前の ななめの窓と、運転席の横の窓（ひと続き。中は空っぽ）
        part("window",
          '<path d="M 178 86 L 192 86 Q 196 86 199 90 L 233 124 Q 236 128 231 128 L 178 128 Z" fill="#bfe4f5" stroke-width="2.5"/>' +
          '<g fill="none" stroke="#ffffff" stroke-width="4" opacity="0.7">' +
            '<path d="M 186 122 L 194 98"/><path d="M 198 122 L 206 100"/>' +
          '</g>') +
        // ふうとう（ドアのあなの中。閉じているときは、ドアでかくれる）
        part("letter",
          '<g class="letter-hop">' + mailLetter(125, 120, 30, 20) + '</g>') +
        // すべるドア（取っ手だけ。窓なし）。x 110〜170、y 90〜185
        part("door",
          '<g class="door-slide">' +
            '<rect x="110" y="90" width="60" height="95" rx="5" fill="' + r.main + '"/>' +
            '<rect x="116" y="95" width="48" height="4" rx="2" fill="' + r.light + '" stroke="none"/>' +
            '<rect x="116" y="174" width="48" height="6" rx="3" fill="' + r.shade + '" stroke="none"/>' +
            '<rect x="158" y="128" width="5" height="18" rx="2.5" fill="' + LINE + '" stroke="none"/>' +
          '</g>') +
        lights(256, 152, 12, 150) +
        tire(65, 23) + tire(215, 23);
    },
    css:
      ".kuruma-car .door-slide, .kuruma-car .letter-hop { transform-origin: 0 0; }\n" +
      ".kc-mail.kw-on .door-slide { animation: kuruma-mail-door 0.7s ease-in-out; }\n" +
      ".kc-mail.kw-on .letter-hop { animation: kuruma-mail-letter 0.7s ease-in-out; }\n" +
      "@keyframes kuruma-mail-door { 0% { transform: translateX(0); } 35%, 65% { transform: translateX(-54px); }" +
      " 100% { transform: translateX(0); } }\n" +
      "@keyframes kuruma-mail-letter { 0%, 35% { transform: translateY(0); } 50% { transform: translateY(-18px); }" +
      " 65%, 100% { transform: translateY(0); } }\n",
    // 「スーッ・ポン」：止まっているエンジンの音（rumble 90Hz、ゆれ浅め）に、ドアがすべる「スーッ」と、
    //   ふうとうが出る「ポン」（sine 330 → 440Hz）。タンクローリーの「ぽこっ」（3回）と聞き分ける。0.7秒
    //   測った結果（0.46・0.1・0.16 のとき）：ピーク 1.114、250Hz より下を削ったもの RMS 0.971、3回連打 0.390。
    //   ピークが 1.1 をこえたので、全体を 0.95倍にした。測った結果：ピーク 1.058、RMS 0.906、削ったもの RMS 0.923
    sound: function () {
      var S = Kuruma.sound;
      if (!S) return;
      var ctx = S.beginSound(0.7, false);
      if (!ctx) return;
      var t = ctx.currentTime;
      S.rumble(ctx, 90, 88, t, 0.7, 0.437, 800, 5, 0.1, 0.7);   // 止まっているエンジン
      S.noise(ctx, t + 0.02, 0.25, 0.095, 1200, 0.6);            // スーッ
      S.tone(ctx, "sine", 330, 440, t + 0.35, 0.12, 0.152);      // ポン
    }
  });

  // =====================================================
  // 24. しろバイ（shirobai、横 260）図鑑のアップデート2
  //    白いオートバイ。前に風よけと白いカバー、まんなかにタンクといす（こい灰。運転する人は描かない）、
  //    うしろに白い荷物入れ。うしろの小さな柱の上に、赤い小さな まるいランプ。タイヤ2つ（自動車より細く、ホイールが大きい）
  //    警察の印・文字・番号・サイレンのスピーカー・運転する人は描かない。点滅しない
  //    仕事（lamp: true、workTime 0）：赤いランプ（.lit）と光の輪（glow）が、パトカーと同じ光り方で やさしく光るだけ
  //      （形は動かない）。ランプと輪は、パトカーと同じ lampPart・glowPart（中心 (45, 105)）
  //    胴体：いちばんうしろの data-part="body" で、すべての部品をつなぎ、すき間をうめる（透けない）
  //    範囲：左は荷物入れ x 25（線をふくめて 23.5）とうしろのタイヤ x 34、右は前のどろよけ x 236、
  //      上は風よけ y 68、ランプの光の輪は x 13〜77・y 73〜137。動かないので、どれも枠の中
  // =====================================================
  // タイヤ1つ（半径 26。下のはし y 215）。回る中心 (0, 0)、.spin
  function bikeTire(cx) {
    return part("tire",
      '<g transform="translate(' + cx + ' 189)"><g class="spin">' +
        '<circle r="26" fill="#4a4a4a"/>' +
        '<circle r="17" fill="#c8ccd0" stroke-width="2.5"/>' +
        '<circle r="5" fill="#8a8a8a" stroke="none"/>' +
        '<g fill="#8a8a8a" stroke="none">' +
          '<circle cx="0" cy="-11" r="2.2"/><circle cx="9.5" cy="5.5" r="2.2"/><circle cx="-9.5" cy="5.5" r="2.2"/>' +
        '</g>' +
      '</g></g>');
  }
  // どろよけ（タイヤの上の弓形。タイヤの中心 (cx, 189)、外がわ半径 33・内がわ半径 28）
  function bikeFender(cx) {
    return '<path d="M ' + (cx - 31) + ' 177.7 A 33 33 0 0 1 ' + (cx + 31) + ' 177.7 L ' + (cx + 26.3) + ' 179.4 ' +
      'A 28 28 0 0 0 ' + (cx - 26.3) + ' 179.4 Z" fill="#ffffff" stroke-width="2.5"/>';
  }
  add({
    id: "shirobai",
    name: "しろばい",
    color: "white",
    width: 260,
    tip: { x: 95, y: 114 },   // いすの上（横幅の 37%）。ランプ（x 38〜52）にかからない
    workTime: 0,
    lamp: true,
    draw: function () {
      return shadow(130, 112) +
        // 胴体（いちばんうしろ）：すべての部品をつなぐ骨組み。部品のあいだのすき間を うめて、うしろ（地面・空）が透けないようにする。
        //   ① エンジンの下の暗い灰色のフレーム（x 58〜176、y 148〜180）、② 荷物入れからタンク・前のカバーまでを
        //   つなぐ、白い まるみのある太い帯（x 40〜215、y 124〜152）
        part("body",
          '<path d="M 66 148 L 166 148 L 176 160 L 160 180 L 70 180 L 58 168 Z" fill="#6e737a"/>' +
          '<rect x="40" y="124" width="175" height="28" rx="13" fill="#ffffff"/>' +
          '<path d="M 52 146 L 204 146" fill="none" stroke="#e3e8ee" stroke-width="4"/>') +
        // タイヤ（うしろ → 前の順）。ほかの部品は、タイヤの上に重ねる
        bikeTire(60) + bikeTire(205) +
        part("body",
          // 前の柱（フォーク）とうしろのうで（灰。太く）。タイヤのまんなかにつながる
          '<path d="M 195 140 L 205 189" fill="none" stroke-width="12"/>' +
          '<path d="M 195 140 L 205 189" fill="none" stroke="#8a8f96" stroke-width="6"/>' +
          '<path d="M 115 165 L 60 189" fill="none" stroke-width="12"/>' +
          '<path d="M 115 165 L 60 189" fill="none" stroke="#8a8f96" stroke-width="6"/>' +
          // マフラー（銀）とエンジン（灰）
          '<rect x="60" y="175" width="70" height="8" rx="4" fill="#c8ccd0"/>' +
          '<rect x="105" y="150" width="45" height="28" rx="8" fill="#8a8f96"/>' +
          // ランプの柱（荷物入れのうしろにかくれる）と、いす
          '<rect x="42" y="112" width="6" height="16" fill="#8a8f96" stroke-width="2.5"/>' +
          '<rect x="60" y="118" width="60" height="12" rx="6" fill="#6e737a"/>' +
          // うしろの荷物入れ
          '<rect x="25" y="125" width="55" height="40" rx="8" fill="#ffffff"/>' +
          '<rect x="31" y="156" width="43" height="5" rx="2.5" fill="#e3e8ee" stroke="none"/>' +
          // タンク
          '<rect x="105" y="120" width="55" height="25" rx="10" fill="#ffffff"/>' +
          '<rect x="112" y="138" width="42" height="4" rx="2" fill="#e3e8ee" stroke="none"/>' +
          // どろよけ（2つ）
          bikeFender(60) + bikeFender(205) +
          // ハンドル（灰の短い線）
          '<path d="M 172 105 L 185 112" fill="none" stroke-width="9"/>' +
          '<path d="M 172 105 L 185 112" fill="none" stroke="#8a8f96" stroke-width="4"/>' +
          // 前のカバー（白）
          '<path d="M 160 160 L 160 118 Q 160 100 180 100 L 205 100 Q 215 104 215 122 L 215 160 Z" fill="#ffffff"/>' +
          '<rect x="165" y="150" width="45" height="5" rx="2.5" fill="#e3e8ee" stroke="none"/>') +
        // 風よけ（前の高いガラス。ななめ）
        part("window",
          '<path d="M 176 104 Q 178 86 190 72 Q 195 68 200 71 Q 212 82 210 104 Z" fill="#bfe4f5" stroke-width="2.5"/>' +
          '<path d="M 187 98 L 195 80" fill="none" stroke="#ffffff" stroke-width="4" opacity="0.7"/>') +
        // 赤い小さな まるいランプと、光の輪（パトカーと同じ部品。ふだんは輪は見えず、仕事のあいだだけ やさしく出る）
        glowPart(45, 105) +
        lampPart(45, 105, 7, 7) +
        lights(211, 128, 20, 140);
    },
    // 「ブン・ブーン」：オートバイのエンジンを2回ふかす音（sawtooth [150, 220, 160]Hz 0.3秒 と [150, 240, 170]Hz 0.42秒、
    //   1200Hz でやわらかく）。サイレンは鳴らさない。スポーツカーの「ブォン！」（1回）と、2回に分かれることで聞き分ける。0.75秒
    //   測った結果（0.3・0.3 のとき）：ピーク 0.600、250Hz より下を削ったもの RMS 0.860、3回連打 0.322。目安の中なので、そのまま
    sound: function () {
      var S = Kuruma.sound;
      if (!S) return;
      var ctx = S.beginSound(0.75, false);
      if (!ctx) return;
      var t = ctx.currentTime;
      S.glide(ctx, "sawtooth", [150, 220, 160], t, 0.3, 0.3, 1200, 0.03, 0.6);          // ブン
      S.glide(ctx, "sawtooth", [150, 240, 170], t + 0.32, 0.42, 0.3, 1200, 0.03, 0.6);   // ブーン
    }
  });

  // =====================================================
  // 25. こうしょさぎょうしゃ（lifttruck、横 300）図鑑のアップデート3
  //    右に水色の運転席、うしろに水色の台。台の上の灰色の台座から、「く」の字の灰色のうでが出て、
  //    先の白いかご（人は乗せない）が運転席の屋根の上にくる。台の前後に支えの足（地面に着けない）。タイヤ2つ
  //    会社の色分け・注意のしま・回転灯・文字は描かない
  //    仕事（0.7秒）：上のうで（ひじ E (55, 82) → かごの付け根 B (200, 76)）が、E を中心に 10度 上がって戻る。
  //      下のうで（付け根 P (150, 150) → E）は動かない。
  //      かご（basket）は、うでと同じ中心 E で −10度 回し（.lift-follow。B がうでの先と同じ場所を通る）、
  //      さらに B を中心に ＋10度 回す（.lift-level。水平のまま）。3つの動きは、時間も ease も同じなので、
  //      どの時刻でも、うでの先とかごは離れず、かごは傾かない
  //    いちばん動いたとき（−10度）の計算：B は E から (145, −6) → (145·cos10° − 6·sin10°, −145·sin10° − 6·cos10°)
  //      ＝ (141.8, −31.1) なので、B' ＝ (196.8, 50.9)
  //      ・かごの上のはし y 50.9 − 28 ＝ 22.9（線をふくめて 21.4。枠の上の目安 16 の中）。ふだんは y 48
  //      ・かごの下のはし y 62.9。ふだん y 88（線をふくめて 89.5）で、運転席の屋根 y 95（線をふくめて 93.5）に当たらない
  //      ・上のうでの先の上のはし y 50.9 − 10 ＝ 40.9
  //    左右：左は台と支えの足 x 15（線をふくめて 13.5）、右はふだんのかご x 256.5・バンパー x 294.5（295 の中）
  // =====================================================
  add({
    id: "lifttruck",
    name: "こうしょさぎょうしゃ",
    color: "sky",
    width: 300,
    tip: { x: 150, y: 70 },   // 上のうでの上（横幅の 50%）
    workTime: 700,
    draw: function () {
      var s = SKY;
      return shadow(152, 136) +
        chassis(15, 284) +
        // 台・台座・燃料の箱・支えの足（前後に1つずつ。下のはし y 204 で、地面に着けない）
        part("body",
          '<rect x="106" y="180" width="44" height="13" rx="4" fill="#6e737a"/>' +
          '<rect x="15" y="156" width="203" height="20" rx="5" fill="' + s.main + '" stroke="none"/>' +
          '<path d="M 22 161 L 210 161" fill="none" stroke="' + s.light + '" stroke-width="4"/>' +
          '<path d="M 22 171 L 210 171" fill="none" stroke="' + s.shade + '" stroke-width="5"/>' +
          '<rect x="15" y="156" width="203" height="20" rx="5" fill="none"/>' +
          '<path d="M 124 158 L 131 141 Q 133 136 139 136 L 165 136 Q 171 136 173 141 L 180 158 Z" fill="#8a8f96"/>' +
          '<path d="M 132 152 L 172 152" fill="none" stroke="#6e737a" stroke-width="5"/>' +
          '<g fill="#8a8f96" stroke-width="2.5">' +
            '<rect x="21" y="171" width="10" height="28" rx="2"/>' +
            '<rect x="16" y="197" width="19" height="7" rx="3"/>' +
            '<rect x="188" y="171" width="10" height="28" rx="2"/>' +
            '<rect x="183" y="197" width="20" height="7" rx="3"/>' +
          '</g>') +
        // うで：下のうで（動かない）→ 上のうで（.lift-arm。ひじ (55, 82) が (0, 0)）→ ひじと付け根のピン
        part("boom",
          '<path d="M 150 150 L 55 82" fill="none" stroke-width="23"/>' +
          '<path d="M 150 150 L 55 82" fill="none" stroke="#8a8f96" stroke-width="18"/>' +
          '<path d="M 138 136 L 74 90" fill="none" stroke="#aab0b6" stroke-width="4"/>' +
          '<g transform="translate(55 82)"><g class="lift-arm">' +
            '<path d="M 0 0 L 145 -6" fill="none" stroke-width="20"/>' +
            '<path d="M 0 0 L 145 -6" fill="none" stroke="#8a8f96" stroke-width="15"/>' +
            '<path d="M 18 -4.5 L 130 -9" fill="none" stroke="#aab0b6" stroke-width="3.5"/>' +
          '</g></g>' +
          '<circle cx="55" cy="82" r="9" fill="#c8ccd0" stroke-width="2.5"/>' +
          '<circle cx="55" cy="82" r="2.5" fill="' + LINE + '" stroke="none"/>' +
          '<circle cx="150" cy="150" r="7" fill="#c8ccd0" stroke-width="2.5"/>') +
        // かご（付け根 B が (0, 0)。横 0〜55、縦 −28〜12）。手すりの奥は、うすい灰の板（うしろが透けない）
        part("basket",
          '<g transform="translate(55 82)"><g class="lift-follow"><g transform="translate(145 -6)"><g class="lift-level">' +
            '<rect x="3" y="-25" width="49" height="21" fill="#dfe3e8" stroke-width="2"/>' +
            '<g fill="#ffffff" stroke-width="2">' +
              '<rect x="1" y="-26" width="6" height="21"/>' +
              '<rect x="17" y="-26" width="5" height="21"/>' +
              '<rect x="33" y="-26" width="5" height="21"/>' +
              '<rect x="48" y="-26" width="6" height="21"/>' +
            '</g>' +
            '<rect x="0" y="-28" width="55" height="7" rx="3.5" fill="#ffffff"/>' +
            '<rect x="0" y="-8" width="55" height="20" rx="6" fill="#ffffff" stroke="none"/>' +
            '<path d="M 7 7 L 48 7" fill="none" stroke="#c5d0dc" stroke-width="5"/>' +
            '<rect x="0" y="-8" width="55" height="20" rx="6" fill="none"/>' +
            '<circle cx="5" cy="1" r="4.5" fill="#c8ccd0" stroke-width="2"/>' +
          '</g></g></g></g>') +
        cab(214, 288, 95, 195, s) +
        lights(283, 165, 16, 159) +
        tire(60) + tire(246);
    },
    css:
      ".kuruma-car .lift-arm, .kuruma-car .lift-follow, .kuruma-car .lift-level { transform-origin: 0 0; }\n" +
      ".kc-lifttruck.kw-on .lift-arm, .kc-lifttruck.kw-on .lift-follow { animation: kuruma-lifttruck-up 0.7s ease-in-out; }\n" +
      ".kc-lifttruck.kw-on .lift-level { animation: kuruma-lifttruck-level 0.7s ease-in-out; }\n" +
      /* 上のうでとかごの位置は −10度、かごの向きは ＋10度（同じ時刻の区切り） */
      "@keyframes kuruma-lifttruck-up { 0% { transform: rotate(0deg); } 35%, 65% { transform: rotate(-10deg); }" +
      " 100% { transform: rotate(0deg); } }\n" +
      "@keyframes kuruma-lifttruck-level { 0% { transform: rotate(0deg); } 35%, 65% { transform: rotate(10deg); }" +
      " 100% { transform: rotate(0deg); } }\n",
    // 「ウィーン・スッ」：静かなエンジンの低い音（sawtooth 100Hz、800Hz でやわらかく）に、高めのやわらかいモーターの音
    //   （triangle 260 → 390Hz で上がって、そのまま保つ）と、止まるときの小さな「スッ」。0.7秒
    //   クレーンしゃ（180 → 260Hz と「カチャ」）より高く、フォークリフト（上がって下がる）とちがい上がって止まる
    //   大きさは目安の値（聞きくらべのページで測って、合わせる）
    sound: function () {
      var S = Kuruma.sound;
      if (!S) return;
      var ctx = S.beginSound(0.7, false);
      if (!ctx) return;
      var t = ctx.currentTime;
      S.tone(ctx, "sawtooth", 100, 98, t, 0.7, 0.29, 800, 0.75);                   // エンジン（低く静かに）
      S.glide(ctx, "triangle", [260, 390, 390], t, 0.54, 0.13, 1500, 0.06, 0.8);   // ウィーン
      S.noise(ctx, t + 0.56, 0.12, 0.09, 2000);                                    // スッ
    }
  });

  // =====================================================
  // 26. きっちんかー（kitchencar、横 280）図鑑のアップデート3
  //    丸い屋根の箱型。大きな横の窓はひらいていて、カウンターに丸パン・食パン・りんご・みかんがならぶ。
  //    窓の上に短いひさし（水色と白）、屋根の上に大きな食パンのかざり。右の前は低い鼻と運転席の窓。
  //    上がクリーム色、下が茶色。タイヤ2つ。屋号・文字・お店のマーク・人は描かない
  //    仕事（0.7秒）：ひさしが上のはし（y 86）を軸に、縦に 1.5倍までひろがって戻る。食パンのかざりが
  //      8px 上がって戻る。窓の中に、白い湯気2つが ふわっと出て消える（1回だけ）
  //    食パンのかざりは、車体より先に描き、下の 10px を屋根のうしろにかくしてある（上がっても、屋根から離れない）
  //    いちばん動いたときの計算：
  //      ・食パンの上のはし y 27.9（線をふくめて 26.4）− 8 ＝ 18.4（枠の上の目安 16 の中）。下のはし y 72 − 8 ＝ 64 で屋根 y 62 より下
  //      ・ひさしの下のはし y 86 ＋ 18 × 1.5 ＝ 113（線をふくめて 115.3）
  //      ・湯気の上のはし：中心 y 127 − 4 ＝ 123、半径 7（線をふくめて 7.75）→ y 115.25（ひさしの下、窓 y 90〜146 の中）
  //    左右：左はバンパー x 10（線をふくめて 8.5）、右はバンパー x 272（線をふくめて 273.5。275 の中）
  // =====================================================
  var KITCHEN_BODY = "M 15 185 L 15 88 Q 15 62 42 62 L 172 62 Q 198 62 198 88 L 198 195 L 25 195 Q 15 195 15 185 Z";
  var KITCHEN_CAB = "M 180 84 L 224 84 Q 233 84 237 92 L 251 124 Q 264 128 264 142 L 264 187 Q 264 195 256 195 " +
    "L 180 195 Z";
  // ひさし（上のはしが y 0）
  var KITCHEN_AWNING = "M 34 0 L 174 0 Q 178 0 179 3 L 184 14 Q 186 18 181 18 L 27 18 Q 22 18 24 14 L 29 3 Q 30 0 34 0 Z";
  add({
    id: "kitchencar",
    name: "あいすくりーむやさん",
    color: "pink",
    width: 280,
    tip: { x: 125, y: 30 },   // ソフトクリームの上
    workTime: 700,
    draw: function () {
      // アイスクリーム屋さん（改善依頼 2026-12-02）：やさしいピンク。屋根にバニラのソフトクリームを横向きに付けた。
      //   カウンターには、コーンのアイス3つ。部品名 topper は、そのまま（05・07 が使う）
      var b = PINK;
      var cream = "#fde0ea";
      return shadow(140, 128) +
        // 横向きのソフトクリーム（左がコーン、右へ うずまきが細くなる。下のはしは車体でかくれる）
        part("topper",
          '<g class="kitchen-topper">' +
            '<rect x="100" y="34" width="24" height="38" rx="12" fill="#fff6dc"/>' +
            '<rect x="118" y="38" width="22" height="32" rx="11" fill="#fff6dc"/>' +
            '<rect x="134" y="42" width="20" height="26" rx="10" fill="#fff6dc"/>' +
            '<path d="M 148 45 Q 164 47 163 55 Q 162 61 150 65 Z" fill="#fff6dc"/>' +
            '<path d="M 66 53 L 104 36 L 104 70 Z" fill="#e3a857"/>' +
            '<path d="M 84 46 L 96 62 M 84 60 L 96 42" fill="none" stroke="#c98a3c" stroke-width="2"/>' +
          '</g>') +
        // 運転席（低い鼻）と前のバンパー。左のはしは、あとで描く車体でかくれる
        part("cab",
          '<path d="' + KITCHEN_CAB + '" fill="' + cream + '" stroke="none"/>' +
          '<path d="M 180 136 L 264 136 L 264 187 Q 264 195 256 195 L 180 195 Z" fill="' + b.main + '" stroke="none"/>' +
          '<path d="M 200 187 L 256 187" fill="none" stroke="' + b.shade + '" stroke-width="6"/>' +
          '<path d="M 202 89 L 224 89" fill="none" stroke="#fffaea" stroke-width="4"/>' +
          '<path d="' + KITCHEN_CAB + '" fill="none"/>' +
          '<path d="M 208 94 L 224 94 Q 228 94 230 98 L 241 122 Q 243 128 237 128 L 208 128 Q 204 128 204 124 L 204 98 ' +
            'Q 204 94 208 94 Z" fill="#bfe4f5" stroke-width="2.5"/>' +
          '<g fill="none" stroke="#ffffff" stroke-width="4" opacity="0.7">' +
            '<path d="M 210 120 L 218 102"/><path d="M 221 120 L 227 106"/>' +
          '</g>' +
          '<rect x="208" y="142" width="13" height="4" rx="2" fill="' + LINE + '" stroke="none"/>' +
          '<rect x="248" y="178" width="24" height="14" rx="5" fill="' + b.shade + '"/>') +
        // 箱の車体と、ひらいた窓の中のカウンター
        part("body",
          '<path d="' + KITCHEN_BODY + '" fill="' + cream + '" stroke="none"/>' +
          '<path d="M 15 136 L 198 136 L 198 195 L 25 195 Q 15 195 15 185 Z" fill="' + b.main + '" stroke="none"/>' +
          '<path d="M 38 69 L 176 69" fill="none" stroke="#fffaea" stroke-width="5"/>' +
          '<path d="M 24 161 L 190 161" fill="none" stroke="' + b.light + '" stroke-width="5"/>' +
          '<path d="M 24 187 L 192 187" fill="none" stroke="' + b.shade + '" stroke-width="6"/>' +
          '<path d="' + KITCHEN_BODY + '" fill="none"/>' +
          // 窓の中（うすい茶色の かべ。上のほうは影）
          '<rect x="32" y="90" width="144" height="56" rx="4" fill="#f6e6ee" stroke="none"/>' +
          '<rect x="34" y="92" width="140" height="14" fill="#ebd3de" stroke="none"/>' +
          '<rect x="32" y="90" width="144" height="56" rx="4" fill="none"/>' +
          // コーンのアイス3つ（バニラ・いちご・ミント）
          '<g stroke-width="2.5">' +
            '<path d="M 48 118 L 58 145 L 68 118 Z" fill="#e3a857"/>' +
            '<circle cx="58" cy="112" r="12" fill="#fff6dc"/>' +
            '<path d="M 94 118 L 104 145 L 114 118 Z" fill="#e3a857"/>' +
            '<circle cx="104" cy="112" r="12" fill="#f7a8c4"/>' +
            '<path d="M 140 118 L 150 145 L 160 118 Z" fill="#e3a857"/>' +
            '<circle cx="150" cy="112" r="12" fill="#bfe8d0"/>' +
          '</g>' +
          // カウンターの板と、うしろのバンパー
          '<rect x="28" y="143" width="152" height="10" rx="4" fill="' + b.light + '"/>' +
          '<rect x="10" y="178" width="24" height="14" rx="5" fill="' + b.shade + '"/>') +
        // ひさし（上のはし y 86 が (0, 0)。.kitchen-awning が縦にひろがる）
        part("awning",
          '<g transform="translate(0 86)"><g class="kitchen-awning">' +
            '<path d="' + KITCHEN_AWNING + '" fill="#ffffff" stroke="none"/>' +
            '<path d="M 34 0 L 174 0 Q 178 0 179 3 L 182.6 11 L 25.4 11 L 29 3 Q 30 0 34 0 Z" fill="' + SKY.light + '" stroke="none"/>' +
            '<path d="' + KITCHEN_AWNING + '" fill="none"/>' +
          '</g></g>') +
        // 湯気（ふだんは見えない）
        part("steam",
          '<g class="kitchen-steam" opacity="0" fill="#ffffff" stroke="#c5d0dc" stroke-width="1.5">' +
            // アイスのあいだに、たてにのぼる つめたい湯気2つ（横にならべると、目のように見えるため）
            '<circle cx="81" cy="124" r="7"/>' +
            '<circle cx="87" cy="113" r="5"/>' +
          '</g>') +
        lights(257, 152, 17, 154) +
        tire(65, 23) + tire(215, 23);
    },
    css:
      ".kuruma-car .kitchen-awning, .kuruma-car .kitchen-topper, .kuruma-car .kitchen-steam { transform-origin: 0 0; }\n" +
      /* 湯気は、ふだんは見えない（opacity 0） */
      ".kuruma-car .kitchen-steam { opacity: 0; }\n" +
      ".kc-kitchencar.kw-on .kitchen-awning { animation: kuruma-kitchencar-awning 0.7s ease-in-out; }\n" +
      ".kc-kitchencar.kw-on .kitchen-topper { animation: kuruma-kitchencar-topper 0.7s ease-in-out; }\n" +
      ".kc-kitchencar.kw-on .kitchen-steam { animation: kuruma-kitchencar-steam 0.7s ease-in-out; }\n" +
      "@keyframes kuruma-kitchencar-awning { 0% { transform: scaleY(1); } 35%, 70% { transform: scaleY(1.5); }" +
      " 100% { transform: scaleY(1); } }\n" +
      "@keyframes kuruma-kitchencar-topper { 0%, 15% { transform: translateY(0); } 40% { transform: translateY(-8px); }" +
      " 65%, 100% { transform: translateY(0); } }\n" +
      "@keyframes kuruma-kitchencar-steam { 0%, 20% { opacity: 0; transform: translateY(4px); } 50%, 60% { opacity: 1; }" +
      " 95%, 100% { opacity: 0; transform: translateY(-4px); } }\n",
    // 「カタン・ジュワッ」：静かなエンジン（rumble 85Hz、ゆれ浅め）に、ひさしがひらく小さな「カタン」と、
    //   やさしく焼く「ジュワッ」（2600Hz の noise を少し長めに、小さく）。0.7秒
    //   大きさは目安の値（聞きくらべのページで測って、合わせる）
    sound: function () {
      var S = Kuruma.sound;
      if (!S) return;
      var ctx = S.beginSound(0.7, false);
      if (!ctx) return;
      var t = ctx.currentTime;
      S.rumble(ctx, 85, 83, t, 0.7, 0.45, 800, 6, 0.1, 0.7);     // 静かなエンジン
      S.tone(ctx, "triangle", 420, 380, t + 0.05, 0.07, 0.104);  // カ
      S.tone(ctx, "triangle", 300, 260, t + 0.14, 0.09, 0.115);  // タン
      S.tone(ctx, "sine", 1568, 1568, t + 0.3, 0.2, 0.08);       // チリン
      S.tone(ctx, "sine", 1976, 1976, t + 0.42, 0.22, 0.07);     // リン
    }
  });

  // =====================================================
  // 27. ばっくほーろーだー（backhoe、横 310）図鑑のアップデート3
  //    まん中に高い運転席（屋根は少しはみ出す）、うしろに大きなタイヤ、前に小さなタイヤ。
  //    前（右）に太いうでと丸いバケット、うしろ（左）に「く」の字の掘るうでと小さなバケット。青1色。
  //    油圧の棒は銀。刃先は銀の丸い帯（歯なし）。会社名・しま模様・回転灯・煙突の煙・人は描かない
  //    仕事（0.7秒）：前のうで（付け根 F (170, 128)）が 20度 上がって戻る（バケットも いっしょに）。
  //      うしろの掘るうでは、ひじ H (54, 62) から先（.backhoe-dig）が、車体のほうへ 14度 寄って戻る。
  //      掘るうでの油圧の棒は、2本とも両はしが同じ部分に付いている（動いても外れない）
  //    いちばん動いたときの計算：
  //      ・前：F から見たバケットのいちばん右の点 (113.4, 70.6) → x ＝ 170 ＋ 113.4·cos20° ＋ 70.6·sin20° ＝ 300.7
  //        （線をふくめて 302.2。305 の中）。この点は 20度までは右へ出つづけるので、ここが最大。
  //        持ち上がった うでの先 (84, 46) → (264.7, 142.5)。胴体（右はし x 212）にも、前のタイヤ（上のはし y 169）にも当たらない
  //      ・うしろ：H から見た小バケットの右はし (−11, 83) → (63.4, 145)。同じ高さの太いうで（ひじより下）の
  //        左のふちは x 69 くらいなので、すき間がある（線をふくめて 4 くらい）。右の下 (−15, 96) → (62.7, 159) で、
  //        支えの柱（x 72〜）に当たらない
  //      ・左のはし：ふだんの小バケット x 14（線をふくめて 12）。動くと右へ寄る
  //      ・上のはし：運転席の屋根 y 52（線をふくめて 50.5）。下のはし：タイヤ y 215
  // =====================================================
  var BACKHOE_BODY = "M 88 144 Q 88 136 96 136 L 150 136 L 150 124 Q 150 118 156 118 L 173 119 L 204 134 " +
    "Q 212 138 212 148 L 212 166 Q 212 176 202 176 L 96 176 Q 88 176 88 166 Z";
  var BACKHOE_CAB = "M 98 142 L 98 70 Q 98 63 105 63 L 155 63 Q 161 63 162 70 L 168 142 Z";
  // 後ろの小さなバケット（付け根が (0, 0)）と、前のバケット（付け根が (0, 0)）。下のはしは まるく、とがらせない
  var BACKHOE_DIG_BUCKET = "M -6 -5 Q -2 -10 5 -6 L 17 1 Q 23 4 21 11 Q 17 27 5 29 Q -6 30 -8 19 Q -9 7 -6 -5 Z";
  var BACKHOE_BUCKET = "M -8 -6 Q -9 -12 -3 -14 L 8 -19 Q 13 -21 15 -16 L 29 22 Q 31 29 23 30 L 2 32 " +
    "Q -6 32 -8 24 Q -4 8 -8 -6 Z";
  add({
    id: "backhoe",
    name: "ばっくほーろーだー",
    color: "blue",
    width: 310,
    tip: { x: 130, y: 52 },   // 運転席の屋根の上（横幅の 42%）
    workTime: 700,
    draw: function () {
      var c = BLUE;
      return shadow(150, 136) +
        // 運転席（高い。窓2枚、屋根は少しはみ出す）。下のはしは、あとで描く本体でかくれる
        part("cab",
          '<path d="' + BACKHOE_CAB + '" fill="' + c.main + '"/>' +
          '<rect x="104" y="71" width="19" height="45" rx="4" fill="#bfe4f5" stroke-width="2.5"/>' +
          '<path d="M 130 71 L 152 71 Q 155 71 155.5 74 L 160 116 L 130 116 Z" fill="#bfe4f5" stroke-width="2.5"/>' +
          '<g fill="none" stroke="#ffffff" stroke-width="4" opacity="0.7">' +
            '<path d="M 109 105 L 117 85"/><path d="M 136 108 L 147 82"/>' +
          '</g>' +
          '<rect x="90" y="52" width="82" height="13" rx="6" fill="' + c.main + '"/>' +
          '<path d="M 98 57 L 164 57" fill="none" stroke="' + c.light + '" stroke-width="3"/>') +
        // 本体：タイヤのあいだの下の枠（灰）→ 本体 → うしろのタイヤの上のどろよけ
        part("body",
          '<rect x="90" y="162" width="130" height="26" rx="7" fill="#8a8f96"/>' +
          '<path d="' + BACKHOE_BODY + '" fill="' + c.main + '" stroke="none"/>' +
          '<path d="M 97 141 L 144 141" fill="none" stroke="' + c.light + '" stroke-width="4"/>' +
          '<path d="M 96 171 L 204 171" fill="none" stroke="' + c.shade + '" stroke-width="6"/>' +
          '<path d="' + BACKHOE_BODY + '" fill="none"/>' +
          '<path d="M 83.4 163 A 40 40 0 0 1 152.6 163 L 148.3 165.5 A 35 35 0 0 0 87.7 165.5 Z" fill="' + c.main + '"/>') +
        // うしろの掘るうで（タイヤより先に描く）：油圧の棒 → 太いうで → 支えの柱 → ひじから先（.backhoe-dig）→ ピン
        part("digarm",
          // 根もとの太いうで（根もと (82, 152) を中心に .backhoe-boom で回る。ショベルカーのブームと同じ）
          '<g transform="translate(82 152)"><g class="backhoe-boom"><g transform="translate(-82 -152)">' +
          '<path d="M 92 144 L 74 96" fill="none" stroke-width="8"/>' +
          '<path d="M 92 144 L 74 96" fill="none" stroke="#c8ccd0" stroke-width="3.5"/>' +
          '<path d="M 54 62 L 82 152" fill="none" stroke-width="20"/>' +
          '<path d="M 54 62 L 82 152" fill="none" stroke="' + c.main + '" stroke-width="14"/>' +
          '<path d="M 55 77 L 73 135" fill="none" stroke="' + c.light + '" stroke-width="3.5"/>' +
          '<circle cx="73" cy="96" r="3.5" fill="#c8ccd0" stroke-width="2"/>' +
          '</g></g></g>' +
          '<rect x="72" y="140" width="22" height="52" rx="5" fill="' + c.main + '"/>' +
          '<path d="M 77 184 L 89 184" fill="none" stroke="' + c.shade + '" stroke-width="6"/>' +
          '<circle cx="82" cy="152" r="5" fill="#c8ccd0" stroke-width="2.5"/>' +
          // ひじから先も、根もとのうでと いっしょに回る（同じ .backhoe-boom）
          '<g transform="translate(82 152)"><g class="backhoe-boom"><g transform="translate(-82 -152)">' +
          // ひじ H (54, 62) が (0, 0)。小バケットの付け根は (−32, 72)
          '<g transform="translate(54 62)"><g class="backhoe-dig">' +
            '<path d="M -14 6 L -32 49" fill="none" stroke-width="8"/>' +
            '<path d="M -14 6 L -32 49" fill="none" stroke="#c8ccd0" stroke-width="3.5"/>' +
            // 棒の両はしを、うでにつなぐ短い金具
            '<path d="M -14 6 L -4 10 M -32 49 L -22 52" fill="none" stroke-width="5"/>' +
            '<path d="M 0 0 L -32 72" fill="none" stroke-width="17"/>' +
            '<path d="M 0 0 L -32 72" fill="none" stroke="' + c.main + '" stroke-width="11"/>' +
            '<path d="M -7 16 L -26 58" fill="none" stroke="' + c.light + '" stroke-width="3"/>' +
            '<g transform="translate(-32 72)"><g class="backhoe-dbucket">' +
              '<path d="' + BACKHOE_DIG_BUCKET + '" fill="' + c.shade + '"/>' +
              '<path d="M 17 7 Q 15 18 7 23" fill="none" stroke="#c8ccd0" stroke-width="5"/>' +
              '<circle r="4.5" fill="#c8ccd0" stroke-width="2"/>' +
            '</g></g>' +
          '</g></g>' +
          '<circle cx="54" cy="62" r="6.5" fill="#c8ccd0" stroke-width="2.5"/>' +
          '</g></g></g>') +
        lights(204, 165, 100, 122) +
        // タイヤ（でこぼこの太いタイヤ。うしろが大きい。うしろ → 前の順）
        tractorTire(118, 183, 32, 7, 16, 15) + tractorTire(222, 192, 23, 5, 14, 11) +
        // 前のうでとバケット（いちばん手前）。付け根 F (170, 128) が (0, 0)。バケットの付け根は (84, 46)
        part("bucket",
          '<g transform="translate(170 128)"><g class="backhoe-lift">' +
            '<path d="M 0 0 L 84 46" fill="none" stroke-width="18"/>' +
            '<path d="M 0 0 L 84 46" fill="none" stroke="' + c.main + '" stroke-width="12"/>' +
            '<path d="M 12 3.5 L 70 35" fill="none" stroke="' + c.light + '" stroke-width="3"/>' +
            '<circle r="7" fill="#c8ccd0" stroke-width="2.5"/>' +
            '<g transform="translate(84 46)"><g class="backhoe-curl">' +
              '<path d="' + BACKHOE_BUCKET + '" fill="' + c.shade + '"/>' +
              '<path d="M -2 -6 Q 0 8 -1 20" fill="none" stroke="' + c.main + '" stroke-width="3"/>' +
              '<path d="M 4 27 L 24 26" fill="none" stroke="#c8ccd0" stroke-width="5"/>' +
              '<circle r="5.5" fill="#c8ccd0" stroke-width="2.5"/>' +
            '</g></g>' +
          '</g></g>');
    },
    css:
      ".kuruma-car .backhoe-lift, .kuruma-car .backhoe-curl, .kuruma-car .backhoe-boom, .kuruma-car .backhoe-dig, " +
        ".kuruma-car .backhoe-dbucket { transform-origin: 0 0; }\n" +
      ".kc-backhoe.kw-on .backhoe-lift { animation: kuruma-backhoe-lift 0.7s ease-in-out; }\n" +
      ".kc-backhoe.kw-on .backhoe-curl { animation: kuruma-backhoe-curl 0.7s ease-in-out; }\n" +
      ".kc-backhoe.kw-on .backhoe-boom { animation: kuruma-backhoe-boom 0.7s ease-in-out; }\n" +
      ".kc-backhoe.kw-on .backhoe-dig { animation: kuruma-backhoe-dig 0.7s ease-in-out; }\n" +
      ".kc-backhoe.kw-on .backhoe-dbucket { animation: kuruma-backhoe-dbucket 0.7s ease-in-out; }\n" +
      /* 前のうで：ホイールローダーと同じ。うでが 55度 上がり、バケットが 25度 かたむく */
      "@keyframes kuruma-backhoe-lift { 0% { transform: rotate(0deg); } 35%, 60% { transform: rotate(-55deg); }" +
      " 100% { transform: rotate(0deg); } }\n" +
      "@keyframes kuruma-backhoe-curl { 0%, 25% { transform: rotate(0deg); } 45%, 60% { transform: rotate(-25deg); }" +
      " 100% { transform: rotate(0deg); } }\n" +
      /* うしろのうで：ショベルカーと同じ、3つの関節（根もと 9度・ひじ・バケット）が順にまがる。
         根もとは右回り（先が車体のほうへ）、ひじとバケットは左回り（先が車体のほうへ寄る） */
      "@keyframes kuruma-backhoe-boom { 0%, 10% { transform: rotate(0deg); } 45%, 70% { transform: rotate(9deg); }" +
      " 100% { transform: rotate(0deg); } }\n" +
      "@keyframes kuruma-backhoe-dig { 0%, 10% { transform: rotate(0deg); } 45%, 70% { transform: rotate(-14deg); }" +
      " 100% { transform: rotate(0deg); } }\n" +
      "@keyframes kuruma-backhoe-dbucket { 0%, 20% { transform: rotate(0deg); } 50%, 70% { transform: rotate(-15deg); }" +
      " 100% { transform: rotate(0deg); } }\n",
    // 「ガゴッ・ザクッ」：重いエンジンの音（rumble 100Hz、1秒に 9回のゆれ）に、2拍の「ガゴッ」（にごった短い音と低い音）と
    //   「ザクッ」。ホイールローダー（80Hz・「ザクッ」が先で「ゴトン」が後）と聞き分ける。0.75秒
    //   大きさは目安の値（聞きくらべのページで測って、合わせる）
    sound: function () {
      var S = Kuruma.sound;
      if (!S) return;
      var ctx = S.beginSound(0.75, false);
      if (!ctx) return;
      var t = ctx.currentTime;
      S.rumble(ctx, 100, 85, t, 0.75, 0.45, 850, 9, 0.2, 0.7);    // 重いエンジン
      S.noise(ctx, t + 0.12, 0.07, 0.15, 600);                    // ガ
      S.tone(ctx, "sine", 160, 90, t + 0.18, 0.12, 0.12);         // ゴッ
      S.noise(ctx, t + 0.46, 0.17, 0.14, 1500, 0.3);              // ザクッ
    }
  });

  // =====================================================
  // 28. じょせつしゃ（snowplow、横 300）図鑑のアップデート3
  //    ロータリー式。うしろ（左）に低いエンジンの箱、まん中に高い運転席、前（右）に丸い大きならせんの箱
  //    （直径 80。丸い羽根3枚）と、上へ立って先がうしろ（左）へ曲がる吹き出し口。タイヤ2つ。赤1色（羽根は銀）
  //    自治体の名前・警戒のしま・回転灯・人は描かない
  //    blower の部品：フレーム・足・吹き出し口・箱・羽根。blower を外しても、車体の下の台（x 16〜206）が残る
  //    仕事（0.7秒）：羽根が まん中 (248, 173) を中心に 1回転する。吹き出し口から 丸い雪のかたまりが
  //      ふわっと出て、左上へ (−54, −13) 飛んで消える（1回だけ）。雪は、ふだん見えない（opacity 0）
  //    いちばん動いたときの計算：
  //      ・雪の上のはし：中心 (190, 46)・半径 13（線をふくめて 13.75）→ y 46 − 13 − 13.75 ＝ 19.25（枠の上の目安 16 の中。
  //        右上の丸は 40 − 13 − 9.75 ＝ 17.25）
  //      ・雪の下のはしは、運転席の屋根（x 182 まで・y 62）にかかる前に、屋根より上へ上がる
  //      ・羽根は、中心から 30 くらいの中で回る（内がわの丸 r 31 の中）
  //    範囲：左はうしろのバンパー x 9（線をふくめて 7.5）、右はらせんの箱 x 288（線をふくめて 289.5。295 の中）、
  //      上は吹き出し口 y 36（線をふくめて 34.5）、下はタイヤ y 215（らせんの箱は y 213）
  // =====================================================
  // 吹き出し口（下から上へ立ち、左へ曲がる。下のはしは らせんの箱でかくれる）
  var SNOW_CHUTE = "M 246 150 L 246 82 Q 246 38 204 38 L 192 38 L 192 61 L 206 61 Q 222 61 222 84 L 221 150 Z";
  // 羽根1枚（中心が (0, 0)。まるい形。とがらせない）
  var SNOW_BLADE = "M -3 -3 C -9 -19 2 -29 14 -26 C 27 -20 20 -5 4 3 Z";
  // タイヤの上の どろよけ（タイヤの中心 (cx, 187)、外がわ半径 35・内がわ半径 30）
  function snowFender(cx) {
    return '<path d="M ' + (cx - 32.9) + ' 175 A 35 35 0 0 1 ' + (cx + 32.9) + ' 175 L ' + (cx + 28.2) + ' 176.7 ' +
      'A 30 30 0 0 0 ' + (cx - 28.2) + ' 176.7 Z" fill="' + RED.shade + '"/>';
  }
  add({
    id: "snowplow",
    name: "じょせつしゃ",
    color: "red",
    width: 300,
    tip: { x: 140, y: 62 },   // 運転席の屋根の上（横幅の 47%）
    workTime: 700,
    draw: function () {
      var r = RED;
      var blades = "";
      for (var k = 0; k < 3; k++) {
        blades += '<path d="' + SNOW_BLADE + '" transform="rotate(' + (k * 120) + ')" fill="#c8ccd0" stroke-width="2.5"/>';
      }
      return shadow(150, 135) +
        // 車体の下の台（灰）・うしろのバンパー・エンジンの箱・運転席の前の短い鼻
        part("body",
          '<rect x="9" y="165" width="16" height="13" rx="4" fill="#c8ccd0"/>' +
          '<rect x="16" y="158" width="190" height="24" rx="7" fill="#8a8f96" stroke="none"/>' +
          '<path d="M 24 176 L 198 176" fill="none" stroke="#6e737a" stroke-width="5"/>' +
          '<rect x="16" y="158" width="190" height="24" rx="7" fill="none"/>' +
          '<path d="M 172 122 L 188 122 Q 198 124 198 136 L 198 164 L 172 164 Z" fill="' + r.main + '"/>' +
          '<path d="M 16 164 L 16 138 Q 16 126 28 126 L 112 126 L 112 164 Z" fill="' + r.main + '" stroke="none"/>' +
          '<path d="M 25 131 L 104 131" fill="none" stroke="' + r.light + '" stroke-width="4"/>' +
          '<path d="M 20 159 L 108 159" fill="none" stroke="' + r.shade + '" stroke-width="6"/>' +
          '<path d="M 16 164 L 16 138 Q 16 126 28 126 L 112 126 L 112 164 Z" fill="none"/>' +
          '<g fill="none" stroke-width="3">' +
            '<path d="M 40 139 L 66 139"/><path d="M 40 147 L 66 147"/>' +
          '</g>') +
        // 運転席（高い。窓1枚。中の人は描かない）
        part("cab",
          '<path d="M 108 164 L 108 82 Q 108 72 118 72 L 165 72 Q 173 72 173.5 80 L 178 164 Z" fill="' + r.main + '"/>' +
          '<path d="M 118 82 L 159 82 Q 164 82 164.3 87 L 166 118 L 118 118 Z" fill="#bfe4f5" stroke-width="2.5"/>' +
          '<g fill="none" stroke="#ffffff" stroke-width="4" opacity="0.7">' +
            '<path d="M 125 111 L 138 89"/><path d="M 137 111 L 150 89"/>' +
          '</g>' +
          '<rect x="118" y="128" width="13" height="4" rx="2" fill="' + LINE + '" stroke="none"/>' +
          '<rect x="104" y="62" width="78" height="13" rx="6" fill="' + r.main + '"/>' +
          '<path d="M 112 67 L 174 67" fill="none" stroke="' + r.light + '" stroke-width="3"/>') +
        part("body", snowFender(60) + snowFender(160)) +
        // 雪（吹き出し口の うしろに重ねて、口のかげから出てくるように見せる。ふだんは見えない）
        part("snow",
          '<g class="snow-fly" opacity="0" fill="#ffffff" stroke="#a9d3ea" stroke-width="1.5">' +
            '<circle cx="190" cy="46" r="13"/>' +
            '<circle cx="203" cy="40" r="9"/>' +
            '<circle cx="202" cy="57" r="10"/>' +
          '</g>') +
        // らせんの道具：車体の前の鼻とつなぐフレーム → 地面近くの足 → 吹き出し口 → 箱 → 羽根
        part("blower",
          '<rect x="188" y="149" width="38" height="17" rx="5" fill="#8a8f96"/>' +
          '<rect x="196" y="163" width="8" height="43" rx="2" fill="#8a8f96" stroke-width="2.5"/>' +
          '<rect x="190" y="204" width="22" height="8" rx="3.5" fill="#8a8f96" stroke-width="2.5"/>' +
          '<path d="' + SNOW_CHUTE + '" fill="' + r.main + '"/>' +
          '<path d="M 239 130 L 239 83 Q 239 46 204 45" fill="none" stroke="' + r.light + '" stroke-width="3.5"/>' +
          '<rect x="217" y="106" width="33" height="11" rx="4" fill="' + r.shade + '"/>' +
          '<rect x="188" y="36" width="8" height="27" rx="3.5" fill="' + r.shade + '"/>' +
          '<circle cx="248" cy="173" r="40" fill="' + r.shade + '"/>' +
          '<circle cx="248" cy="173" r="31" fill="#6e737a" stroke-width="2.5"/>' +
          '<g transform="translate(248 173)"><g class="snow-spin">' +
            blades +
            '<circle r="8" fill="#c8ccd0" stroke-width="2.5"/>' +
            '<circle r="2.5" fill="' + LINE + '" stroke="none"/>' +
          '</g></g>') +
        lights(188, 137, 18, 136) +
        tractorTire(60, 187, 28, 5, 16, 13) + tractorTire(160, 187, 28, 5, 16, 13);
    },
    css:
      ".kuruma-car .snow-spin, .kuruma-car .snow-fly { transform-origin: 0 0; }\n" +
      /* 雪は、ふだんは見えない（opacity 0） */
      ".kuruma-car .snow-fly { opacity: 0; }\n" +
      ".kc-snowplow.kw-on .snow-spin { animation: kuruma-snowplow-spin 0.7s ease-in-out; }\n" +
      ".kc-snowplow.kw-on .snow-fly { animation: kuruma-snowplow-snow 0.7s linear; }\n" +
      "@keyframes kuruma-snowplow-spin { from { transform: rotate(0deg); } to { transform: rotate(360deg); } }\n" +
      "@keyframes kuruma-snowplow-snow { 0%, 12% { opacity: 0; transform: translate(0, 0); }" +
      " 35% { opacity: 1; transform: translate(-16px, -7px); } 62% { opacity: 1; transform: translate(-36px, -11px); }" +
      " 95%, 100% { opacity: 0; transform: translate(-54px, -13px); } }\n",
    // 「ゴーッ・シュワー」：力強いエンジンの音（rumble 92Hz、1秒に 20回の細かいゆれ）に、
    //   やわらかい風の「シュワー」（1800Hz の noise を長めに、小さく）。0.75秒
    //   大きさは目安の値（聞きくらべのページで測って、合わせる）
    sound: function () {
      var S = Kuruma.sound;
      if (!S) return;
      var ctx = S.beginSound(0.75, false);
      if (!ctx) return;
      var t = ctx.currentTime;
      S.rumble(ctx, 92, 100, t, 0.75, 0.45, 850, 20, 0.12, 0.7);   // ゴーッ
      S.noise(ctx, t + 0.2, 0.55, 0.1, 1800, 0.55);                // シュワー
    }
  });

  // =====================================================
  // 29. ようちえんばす（kinderbus、横 280）図鑑のアップデート3
  //    まるい短いバス。前（右）に、客室より低い 短い丸いボンネット。屋根の上に 猫の耳2つ（茶色。中はうすいピンク）。
  //    横の丸い窓3枚と運転席の窓、前よりに2枚折りのドア。茶色に、うすい黄色の波の帯。タイヤ2つ
  //    （2026-12-02 の改善依頼で、ようちえんばす → 猫のバス「ねこばす」に変えた。id は kinderbus のまま）
  //    文字・目玉のかざりは描かない。窓の中の人は描かない
  //    横の窓3枚（ガラスの部分）：x 24・66・108、y 84、横 36 × 縦 40、角の丸み 11
  //    仕事（0.7秒）：ドアが 左のはし（x 149）を軸に、横幅 1 → 0.3 → 1 倍にたたまれて開く。中にステップが見える
  //    いちばん動いたとき：ドアは x 149〜180 → 149〜158。ドアの場所の中だけで動き、窓にかからない。枠の中
  //    耳は、車体より先に描き、下を屋根のうしろにかくす
  //    耳は、猫らしく見えるように 前（右）の運転席の上に2つ並べる（x 122〜208）
  //    範囲：左はうしろのバンパー x 10（線をふくめて 8.5）、右は前のバンパー x 270（線をふくめて 271.5。275 の中）、
  //      上は耳 y 32（線をふくめて 30.5）
  // =====================================================
  var KINDER_BODY = "M 15 183 L 15 90 Q 15 66 39 66 L 190 66 Q 207 66 210 80 L 218 125 Q 219 132 227 132 " +
    "L 236 132 Q 262 135 262 160 L 262 185 Q 262 195 252 195 L 25 195 Q 15 195 15 183 Z";
  var KINDER_FRONT_WINDOW = "M 190 84 L 196 84 Q 201 84 202 89 L 208 119 Q 209 124 204 124 L 190 124 " +
    "Q 186 124 186 120 L 186 88 Q 186 84 190 84 Z";
  add({
    id: "kinderbus",
    name: "ねこばす",
    color: "brown",
    width: 280,
    tip: { x: 165, y: 54 },   // 前の2つの耳のあいだ（耳を指でかくしすぎない所。横幅の 59%）
    workTime: 700,
    draw: function () {
      // 猫のバス（改善依頼 2026-12-02）：屋根の花を、猫の耳2つ（茶色。中はうすいピンク）にした。色は茶色
      var p = BROWN;
      var yellow = "#ffe9a8";
      var frame = "#fffaf0";
      // 横の丸い窓3枚（白っぽいわく → ガラス → 白いななめの線）
      var windows = "";
      for (var i = 0; i < 3; i++) {
        var wx = 24 + i * 42;
        windows += '<rect x="' + (wx - 3) + '" y="81" width="42" height="46" rx="14" fill="' + frame + '" stroke-width="2"/>' +
          '<rect x="' + wx + '" y="84" width="36" height="40" rx="11" fill="#bfe4f5" stroke-width="2"/>' +
          '<path d="M ' + (wx + 8) + ' 114 L ' + (wx + 20) + ' 92" fill="none" stroke="#ffffff" stroke-width="4" opacity="0.7"/>';
      }
      return shadow(140, 128) +
        // 猫の耳2つ（下は屋根のうしろにかくれる）
        part("ears",
          '<path d="M 122 74 Q 124 46 130 36 Q 133 32 137 35 L 162 66 L 162 74 Z" fill="' + p.main + '"/>' +
          '<path d="M 132 66 Q 133 50 136 44 L 152 58 L 152 66 Z" fill="#f7b5cb" stroke="none"/>' +
          '<path d="M 208 80 Q 206 46 200 36 Q 197 32 193 35 L 168 66 L 168 74 Z" fill="' + p.main + '"/>' +
          '<path d="M 198 66 Q 197 50 194 44 L 178 58 L 178 66 Z" fill="#f7b5cb" stroke="none"/>') +
        // 車体：ピンク → 黄色い波の帯 → タイヤのまわり → ドアのあな（中とステップ）→ バンパー
        part("body",
          '<path d="' + KINDER_BODY + '" fill="' + p.main + '" stroke="none"/>' +
          '<path d="M 15 150 L 25 150 q 15.5 -12 31 0 t 31 0 t 31 0 t 31 0 t 31 0 t 31 0 t 31 0 L 262 150 ' +
            'L 262 168 L 15 168 Z" fill="' + yellow + '" stroke="none"/>' +
          '<path d="M 38 73 L 188 73" fill="none" stroke="' + p.light + '" stroke-width="5"/>' +
          '<path d="M 24 188 L 254 188" fill="none" stroke="' + p.shade + '" stroke-width="6"/>' +
          '<path d="' + KINDER_BODY + '" fill="none"/>' +
          '<g fill="' + p.shade + '" stroke="none">' +
            '<path d="M 35 194 A 27 27 0 0 1 89 194 Z"/><path d="M 197 194 A 27 27 0 0 1 251 194 Z"/>' +
          '</g>' +
          '<rect x="149" y="82" width="31" height="106" rx="3" fill="#8a8f96"/>' +
          '<g fill="#c8ccd0" stroke-width="2">' +
            '<rect x="152" y="162" width="25" height="9" rx="2"/>' +
            '<rect x="152" y="175" width="25" height="9" rx="2"/>' +
          '</g>' +
          '<rect x="10" y="178" width="22" height="14" rx="5" fill="#c8ccd0"/>' +
          '<rect x="248" y="178" width="22" height="14" rx="5" fill="#c8ccd0"/>') +
        part("window",
          windows +
          '<path d="' + KINDER_FRONT_WINDOW + '" fill="none" stroke-width="9"/>' +
          '<path d="' + KINDER_FRONT_WINDOW + '" fill="none" stroke="' + frame + '" stroke-width="5"/>' +
          '<path d="' + KINDER_FRONT_WINDOW + '" fill="#bfe4f5" stroke-width="2"/>' +
          '<path d="M 192 114 L 199 96" fill="none" stroke="#ffffff" stroke-width="4" opacity="0.7"/>') +
        // 2枚折りのドア（左のはし x 149 が (0, 0)）。波の帯は、車体の帯とつながる形
        part("door",
          '<g transform="translate(149 0)"><g class="kinder-door">' +
            '<rect x="0" y="82" width="31" height="106" rx="3" fill="' + p.main + '" stroke="none"/>' +
            '<path d="M 0 150 q 15.5 -12 31 0 L 31 168 L 0 168 Z" fill="' + yellow + '" stroke="none"/>' +
            '<rect x="0" y="82" width="31" height="106" rx="3" fill="none"/>' +
            '<g fill="#bfe4f5" stroke-width="2">' +
              '<rect x="4" y="89" width="9" height="45" rx="4"/>' +
              '<rect x="18" y="89" width="9" height="45" rx="4"/>' +
            '</g>' +
            '<path d="M 15.5 84 L 15.5 186" fill="none" stroke-width="2"/>' +
          '</g></g>') +
        lights(254, 150, 17, 132) +
        tire(62) + tire(224);
    },
    css:
      ".kuruma-car .kinder-door { transform-origin: 0 0; }\n" +
      ".kc-kinderbus.kw-on .kinder-door { animation: kuruma-kinderbus-door 0.7s ease-in-out; }\n" +
      "@keyframes kuruma-kinderbus-door { 0% { transform: scale(1, 1); } 30%, 65% { transform: scale(0.3, 1); }" +
      " 95%, 100% { transform: scale(1, 1); } }\n",
    // 「プシュー・ポワン」：静かなエンジン（rumble 95Hz、ゆれ浅め）に、ドアの空気の「プシュー」と、
    //   やわらかく上がる低めの1音「ポワン」。ゆうびんしゃ（「スーッ・ポン」）より、風の音を高く、
    //   終わりの音を低く長くして聞き分ける。0.75秒
    //   大きさは目安の値（聞きくらべのページで測って、合わせる）
    sound: function () {
      var S = Kuruma.sound;
      if (!S) return;
      var ctx = S.beginSound(0.75, false);
      if (!ctx) return;
      var t = ctx.currentTime;
      S.rumble(ctx, 95, 93, t, 0.75, 0.39, 800, 6, 0.1, 0.7);                 // 静かなエンジン
      S.noise(ctx, t + 0.02, 0.28, 0.095, 2800, 0.5);                         // プシュー
      S.glide(ctx, "triangle", [220, 330, 330], t + 0.38, 0.36, 0.16, 1200, 0.04, 0.5);   // ポワン
    }
  });

  // =====================================================
  // 30. あすふぁるとふぃにっしゃー（paver、横 310）図鑑のアップデート3
  //    前（右）に、口のひらいた箱（上が広い台形）と、材料の まるい山。まん中に、柱2本の屋根・いす・ハンドル。
  //    下にキャタピラ、うしろ（左）に、腕でつないだ平らな板。緑1色と灰。タイヤなし
  //    地面の道・煙突・会社名・マーク・文字・回転灯・人は描かない
  //    部品を外しても、うしろの形が残るように：body に、本体・箱の受け皿と山・キャタピラの内がわの台（灰）を描く
  //    仕事（0.7秒）：箱の横の板（hopper。.paver-wing）が、下のはし（y 168）を軸に、縦に 1.6倍になって
  //      持ち上がって戻る（上のはしが 24px 上がる）。同時に、うしろの板と腕（screed。.paver-screed）が
  //      下へ 4px・うしろへ 6px すべって戻る
  //    いちばん動いたときの計算：
  //      ・横の板の上のはし y 168 − 40 × 1.6 ＝ 104（線をふくめて 101.6）。屋根（x 190 まで）より右で、当たらない。
  //        左右は変わらない（右のはし x 298、線をふくめて 299.5。305 の中）
  //      ・うしろの板の左のはし x 16 − 6 ＝ 10（線をふくめて 8.5）、下のはし y 206 ＋ 4 ＝ 210（線をふくめて 211.5。
  //        214 の中）。腕の右のはし x 114 − 6 ＝ 108 は、本体の左のはし x 92 より 16 内がわ（すき間はできない）
  //    範囲：上は屋根 y 58（線をふくめて 56.5）、下はキャタピラ y 215
  // =====================================================
  var PAVER_TRACK = "M 108 174 L 232 174 A 17.75 17.75 0 0 1 232 209.5 L 108 209.5 A 17.75 17.75 0 0 1 108 174 Z";
  // 箱の横の板（下のはしが y 0。上が広い台形）
  var PAVER_WING = "M 198 -40 L 296 -40 Q 299 -40 298 -37 L 285 -3 Q 284 0 280 0 L 208 0 Q 204 0 203 -3 L 196 -37 " +
    "Q 195 -40 198 -40 Z";
  // キャタピラの車輪（大。中心の高さ 191.75）とローラー（小）
  function paverWheel(cx) {
    return '<g transform="translate(' + cx + ' 191.75)"><g class="spin">' +
      '<circle r="12" fill="#8a8f96" stroke="#3a2614" stroke-width="2.5"/>' +
      '<circle r="4" fill="#555555" stroke="none"/>' +
      '<g fill="#c8ccd0" stroke="none">' +
        '<circle cx="0" cy="-7.5" r="1.8"/><circle cx="6.5" cy="3.8" r="1.8"/><circle cx="-6.5" cy="3.8" r="1.8"/>' +
      '</g></g></g>';
  }
  function paverRoller(cx) {
    return '<g transform="translate(' + cx + ' 200)"><g class="spin spin-fast">' +
      '<circle r="5.5" fill="#8a8f96" stroke="#3a2614" stroke-width="2"/>' +
      '<circle cx="0" cy="-2.6" r="1.4" fill="#c8ccd0" stroke="none"/>' +
      '</g></g>';
  }
  add({
    id: "paver",
    name: "あすふぁるとふぃにっしゃー",
    color: "green",
    width: 310,
    tip: { x: 140, y: 58 },   // 屋根の上（横幅の 45%）
    workTime: 700,
    draw: function () {
      var g = GREEN;
      return shadow(155, 140) +
        // 柱2本の屋根・いす・ハンドル。下のはしは、あとで描く本体でかくれる
        part("cab",
          '<path d="M 106 66 L 106 144" fill="none" stroke-width="11"/>' +
          '<path d="M 106 66 L 106 144" fill="none" stroke="#8a8f96" stroke-width="6"/>' +
          '<path d="M 180 66 L 180 144" fill="none" stroke-width="11"/>' +
          '<path d="M 180 66 L 180 144" fill="none" stroke="#8a8f96" stroke-width="6"/>' +
          '<rect x="119" y="96" width="12" height="48" rx="6" fill="#6e737a"/>' +
          '<rect x="119" y="124" width="31" height="13" rx="5" fill="#6e737a"/>' +
          '<path d="M 164 142 L 157 112" fill="none" stroke-width="8"/>' +
          '<path d="M 164 142 L 157 112" fill="none" stroke="#6e737a" stroke-width="4"/>' +
          '<ellipse cx="155" cy="109" rx="11" ry="4" transform="rotate(-28 155 109)" fill="#8a8f96" stroke-width="2.5"/>' +
          '<rect x="94" y="58" width="98" height="12" rx="6" fill="' + g.main + '"/>' +
          '<path d="M 102 62 L 184 62" fill="none" stroke="' + g.light + '" stroke-width="3"/>') +
        // うしろの腕と平らな板（右のはしは、本体のうしろにかくれる）
        part("screed",
          '<g class="paver-screed">' +
            '<path d="M 46 190 L 70 162 L 114 155" fill="none" stroke-width="15"/>' +
            '<path d="M 46 190 L 70 162 L 114 155" fill="none" stroke="#8a8f96" stroke-width="10"/>' +
            '<rect x="30" y="178" width="38" height="18" rx="5" fill="#8a8f96"/>' +
            '<rect x="16" y="192" width="64" height="14" rx="5" fill="#8a8f96" stroke="none"/>' +
            '<path d="M 22 201 L 74 201" fill="none" stroke="#6e737a" stroke-width="5"/>' +
            '<rect x="16" y="192" width="64" height="14" rx="5" fill="none"/>' +
            '<circle cx="50" cy="186" r="4.5" fill="#c8ccd0" stroke-width="2"/>' +
          '</g>') +
        // 本体：キャタピラの内がわの台 → 前の台と押すローラー → 材料の山 → 箱の受け皿 → 本体と通気口の箱
        part("body",
          '<rect x="100" y="166" width="144" height="32" rx="9" fill="#6e737a"/>' +
          '<rect x="236" y="161" width="56" height="16" rx="5" fill="#8a8f96"/>' +
          '<circle cx="292" cy="180" r="9" fill="#8a8f96"/>' +
          '<circle cx="292" cy="180" r="2.5" fill="' + LINE + '" stroke="none"/>' +
          '<path d="M 204 142 Q 210 126 224 120 Q 233 104 248 105 Q 262 101 270 116 Q 283 124 288 142 Z" fill="#4a4a4a"/>' +
          '<path d="M 232 117 Q 238 111 247 111" fill="none" stroke="#6e737a" stroke-width="4"/>' +
          '<path d="M 200 138 L 290 138 L 281 168 L 206 168 Z" fill="' + g.shade + '"/>' +
          '<rect x="170" y="116" width="24" height="30" rx="6" fill="' + g.main + '"/>' +
          '<g fill="none" stroke-width="3">' +
            '<path d="M 176 125 L 188 125"/><path d="M 176 133 L 188 133"/>' +
          '</g>' +
          '<rect x="92" y="139" width="116" height="34" rx="8" fill="' + g.main + '" stroke="none"/>' +
          '<path d="M 100 144 L 168 144" fill="none" stroke="' + g.light + '" stroke-width="4"/>' +
          '<path d="M 98 164 L 200 164" fill="none" stroke="' + g.shade + '" stroke-width="5"/>' +
          '<rect x="92" y="139" width="116" height="34" rx="8" fill="none"/>') +
        // 箱の横の板（下のはし y 168 が (0, 0)。.paver-wing が縦にのびて、持ち上がって見える）
        part("hopper",
          '<g transform="translate(0 168)"><g class="paver-wing">' +
            '<path d="' + PAVER_WING + '" fill="' + g.main + '" stroke="none"/>' +
            '<path d="M 204 -34 L 290 -34" fill="none" stroke="' + g.light + '" stroke-width="4"/>' +
            '<path d="M 210 -6 L 278 -6" fill="none" stroke="' + g.shade + '" stroke-width="5"/>' +
            '<path d="' + PAVER_WING + '" fill="none"/>' +
          '</g></g>') +
        // キャタピラ（車輪・ローラーもこの中。タイヤの部品は作らない）
        part("track",
          '<path class="tread" d="' + PAVER_TRACK + '" fill="none" stroke="#333333" stroke-width="11"' +
            ' stroke-dasharray="6 6" stroke-linecap="butt"/>' +
          '<path d="' + PAVER_TRACK + '" fill="#454545" stroke="#3a2614"/>' +
          paverWheel(108) + paverWheel(232) +
          paverRoller(140) + paverRoller(170) + paverRoller(200) +
          '<rect x="128" y="180" width="84" height="9" rx="4.5" fill="' + g.main + '" stroke-width="2.5"/>') +
        lights(192, 154, 95, 148);
    },
    css:
      ".kuruma-car .paver-wing, .kuruma-car .paver-screed { transform-origin: 0 0; }\n" +
      ".kc-paver.kw-on .paver-wing { animation: kuruma-paver-wing 0.7s ease-in-out; }\n" +
      ".kc-paver.kw-on .paver-screed { animation: kuruma-paver-screed 0.7s ease-in-out; }\n" +
      "@keyframes kuruma-paver-wing { 0% { transform: scaleY(1); } 35%, 65% { transform: scaleY(1.6); }" +
      " 100% { transform: scaleY(1); } }\n" +
      "@keyframes kuruma-paver-screed { 0% { transform: translate(0, 0); } 35%, 65% { transform: translate(-6px, 4px); }" +
      " 100% { transform: translate(0, 0); } }\n",
    // 「ゴゴゴ・サーッ」：ゆっくりした低い機械の音（rumble 84Hz、1秒に 5回の大きめのゆれ）に、
    //   小さな機械のうなり（triangle 310→290Hz）と、あとから落ち着いた「サーッ」（1500Hz の noise を小さく）。
    //   ロードローラー（ゆっくりゆれる「ゴロン」だけ）・グレーダーとは、後半の「サーッ」で聞き分ける。0.75秒
    //   大きさは聞きくらべのページで測って、目安の中に合わせた
    sound: function () {
      var S = Kuruma.sound;
      if (!S) return;
      var ctx = S.beginSound(0.75, false);
      if (!ctx) return;
      var t = ctx.currentTime;
      S.rumble(ctx, 84, 82, t, 0.75, 0.41, 900, 5, 0.3, 0.7);      // ゴゴゴ
      S.glide(ctx, "triangle", [310, 290], t, 0.75, 0.12, 1500, 0.1, 0.75);   // 機械のうなり（小さく、ずっと）
      S.noise(ctx, t + 0.34, 0.4, 0.115, 1500, 0.6);               // サーッ
    }
  });

  // =====================================================
  // 31. どうろぱとろーるかー（roadpatrol、横 290）
  //    黄色の、丸みのある小さめの SUV（短いボンネット、うしろは ななめに下がるハッチ、黒っぽいフェンダー）。
  //    屋根のうしろ半分に、前の面が ななめの 背の高い黄色い台。その上に、台より少し長い 横長の黄色い灯り。
  //    ドアの高さに白い帯、前とうしろの下の端に 赤と白の ななめじま（わくなし。車体の形で切りぬく）。人・文字・数字・マーク・顔は描かない
  //    台は、車体より先に描く（下の部分は屋根の内がわにかくれる）
  //    仕事：灯りがゆっくり明るくなって戻り、台と灯り（と光の輪）が いっしょに 10px すーっと上がって戻る。点滅しない
  //    枠の中の計算（線の太さ 3 の半分 1.5 もふくむ。x 5〜285、y 16〜215）
  //      左のはし：うしろのバンパー x 28 → 26.5。右のはし：前のバンパー x 279 → 280.5
  //      上のはし：灯り y 48 → 46.5、上がったとき y 38 → 36.5。光の輪 y 32、上がったとき y 22
  //      下のはし：タイヤ y 215
  //      台：下のはし y 116（屋根 y 104 の 12px 内がわ）。10px 上がっても y 106 で、屋根から離れない
  // =====================================================
  var PATROL_BODY = "M 32 180 L 32 150 Q 32 142 37 136 L 56 112 Q 63 104 76 104 L 162 104 Q 174 104 182 112 " +
    "L 207 138 L 250 146 Q 272 150 272 170 L 272 180 Q 272 190 262 190 L 42 190 Q 32 190 32 180 Z";
  // 屋根の上の台（横から見て台形。前の面が ななめ）
  var PATROL_STAND = "M 68 118 L 68 68 Q 68 64 73 64 L 128 64 Q 133 64 135 67 L 158 118 Z";
  add({
    id: "roadpatrol",
    name: "どうろぱとろーるかー",
    color: "yellow",
    width: 290,
    tip: { x: 106, y: 48 },   // 灯りの上（横幅の 37%）
    workTime: 700,
    lamp: true,
    draw: function (uid) {
      var y = YELLOW;
      return shadow(154, 132) +
        // 黄色い光の輪（灯りのまわり。台と いっしょに上がる）。今の glowPart は赤いので、ここで描く
        '<g data-part="glow"><g class="rp-sign">' +
          '<ellipse cx="106" cy="56" rx="62" ry="24" fill="#fff3c4" opacity="0.55"/>' +
          '<ellipse cx="106" cy="56" rx="54" ry="17" fill="#ffe066" opacity="0.5"/>' +
        '</g></g>' +
        // 屋根の上の黄色い台
        part("sign",
          '<g class="rp-sign">' +
            '<path d="' + PATROL_STAND + '" fill="' + y.main + '"/>' +
            '<path d="M 75 72 L 74 98" fill="none" stroke="' + y.light + '" stroke-width="4"/>' +
            '<path d="M 135 76 L 152 112" fill="none" stroke="' + y.shade + '" stroke-width="4"/>' +
          '</g>') +
        // 台の上の横長の黄色い灯り（両はし丸、中に区切り線）。.lit が光る
        part("lamp",
          '<g class="rp-sign">' +
            '<rect x="58" y="48" width="96" height="17" rx="8.5" fill="#ffd93d"/>' +
            '<rect class="lit" x="61" y="51" width="90" height="11" rx="5.5" fill="#fffbe0" stroke="none"/>' +
            '<path d="M 90 50 L 90 63 M 122 50 L 122 63" fill="none" stroke="#d99a16" stroke-width="2"/>' +
          '</g>') +
        part("body",
          '<path d="' + PATROL_BODY + '" fill="' + y.main + '" stroke="none"/>' +
          '<path d="M 78 109 L 160 109" fill="none" stroke="' + y.light + '" stroke-width="4"/>' +
          '<path d="M 212 143 L 248 150" fill="none" stroke="' + y.light + '" stroke-width="4"/>' +
          // ドアの高さの白い帯
          '<path d="M 32 150 L 261 150 Q 269 154 271 163 L 32 163 Z" fill="#ffffff" stroke="none"/>' +
          // 前とうしろの下の赤と白の ななめじま。わくを付けず、車体の形で切りぬいて、ボディの端まで ぬる（左右対称）
          '<clipPath id="' + uid + 'patrol-body"><path d="' + PATROL_BODY + '"/></clipPath>' +
          '<g clip-path="url(#' + uid + 'patrol-body)" stroke="none">' +
            // うしろ
            '<path d="M 72 190 L 54 163 L 20 163 L 20 190 Z" fill="#ffffff"/>' +
            '<path d="M 72 190 L 54 163 L 46 163 L 64 190 Z M 56 190 L 38 163 L 30 163 L 48 190 Z M 40 190 L 22 163 L 20 163 L 20 173 L 32 190 Z" fill="#e5483b"/>' +
            // 前
            '<path d="M 232 190 L 250 163 L 284 163 L 284 190 Z" fill="#ffffff"/>' +
            '<path d="M 232 190 L 250 163 L 258 163 L 240 190 Z M 248 190 L 266 163 L 274 163 L 256 190 Z M 264 190 L 282 163 L 284 163 L 284 173 L 272 190 Z" fill="#e5483b"/>' +
          '</g>' +
          '<path d="' + PATROL_BODY + '" fill="none"/>' +
          // ドアのさかい目と取っ手
          '<path d="M 96 134 L 96 180 M 140 106 L 140 184 M 196 138 L 196 168" fill="none" stroke-width="1.5"/>' +
          '<rect x="103" y="142" width="12" height="4" rx="2" fill="' + LINE + '" stroke="none"/>' +
          '<rect x="147" y="142" width="12" height="4" rx="2" fill="' + LINE + '" stroke="none"/>' +
          // 黒っぽいフェンダーの縁と、下の帯
          '<g fill="#4a4a4a" stroke="none">' +
            '<path d="M 50 189 A 30 30 0 0 1 110 189 Z"/><path d="M 184 189 A 30 30 0 0 1 244 189 Z"/>' +
            '<rect x="108" y="181" width="78" height="8"/>' +
          '</g>' +
          // うしろと前のバンパー
          '<rect x="28" y="176" width="16" height="14" rx="5" fill="#6e737a"/>' +
          '<rect x="260" y="180" width="19" height="11" rx="5" fill="#6e737a"/>') +
        part("window",
          '<path d="M 48 134 L 65 116 Q 68 113 73 113 L 92 113 L 92 134 Z" fill="#bfe4f5" stroke-width="2.5"/>' +
          '<rect x="100" y="113" width="36" height="21" rx="3" fill="#bfe4f5" stroke-width="2.5"/>' +
          '<path d="M 144 113 L 165 113 Q 171 113 175 117 L 193 135 L 144 135 Z" fill="#bfe4f5" stroke-width="2.5"/>' +
          '<g fill="none" stroke="#ffffff" stroke-width="4" opacity="0.7">' +
            '<path d="M 67 130 L 79 117"/><path d="M 108 130 L 119 117"/><path d="M 153 130 L 163 117"/>' +
          '</g>') +
        lights(259, 158, 36, 139) +
        tire(80, 23) + tire(214, 23);
    },
    css:
      ".kc-roadpatrol.kw-on .rp-sign { animation: kuruma-roadpatrol-sign 0.7s ease-in-out; }\n" +
      "@keyframes kuruma-roadpatrol-sign { 0% { transform: translateY(0); } 35%, 65% { transform: translateY(-10px); }" +
      " 100% { transform: translateY(0); } }\n",
    // 「ウーウー」：パトカーと同じ 上がって下がる「ウー」を2回。1.4秒
    //   triangle 450 → 850 → 450Hz に、同じ高さの変化の 弱い sawtooth を やわらかく（1400Hz で）重ねる。
    //   重ねた分だけ triangle を小さくして、パトカーと同じくらいの大きさにしている
    sound: function () {
      var S = Kuruma.sound;
      if (!S) return;
      var ctx = S.beginSound(1.4, false);
      if (!ctx) return;
      var t = ctx.currentTime;
      for (var i = 0; i < 2; i++) {
        S.glide(ctx, "triangle", [450, 850, 450], t + i * 0.7, 0.7, 0.145, 1800, 0.08, 0.7);   // ウー
        S.glide(ctx, "sawtooth", [450, 850, 450], t + i * 0.7, 0.7, 0.035, 1400, 0.08, 0.7);   // 重ねる音
      }
    }
  });

  // =====================================================
  // 32. おふろーどかー（offroad、横 280）
  //    角ばった背の高い車体（青みどり）、大きなでこぼこタイヤ2つ、屋根のキャリア、うしろの予備のタイヤ。
  //    タイヤの上は 丸いホイールアーチの切り欠き（中は暗い色）。その中に、黄色い太いコイルバネを1つずつ。
  //    タイヤのあいだは、車体が下までのびて 下フレームと重なる。前の面の格子や丸い目のようなライトは描かない
  //    仕事：車体まわり（.or-bounce）が、タイヤとフレームの上で上下にゆれる（0 → +6 → −10 → +3 → 0）。バネは動かない
  //    枠の中の計算（線の太さもふくむ。x 5〜275、y 16〜215）
  //      左のはし：予備のタイヤ x 16 → 14.5。右のはし：前のバンパー x 268 → 269.5
  //      上のはし：キャリア y 50 → 48.5、上がったとき y 40 → 38.5。下のはし：タイヤ y 215
  //      フレーム y 142〜179。車体の下のはし y 160 は、10px 上がっても 150 で、離れない
  //      アーチの天井 y 118（縁をふくめて 124）：6px 沈んでも 130 で、タイヤの上のはし y 143 に当たらない
  //      アーチの横のはし：タイヤのまん中から 40（タイヤの半径 36）。まん中の車体は x 112〜172 で、
  //        タイヤ（x 36〜108、176〜248）にかからない
  //      バネ：y 114〜168（線をふくめて 109 から）。4px 沈んでも ボンネットから はみ出さない。下のはしはタイヤのうしろ
  // =====================================================
  var OFFROAD_BODY = "M 36 125 L 36 78 Q 36 68 46 68 L 170 68 Q 179 68 182 76 L 193 103 L 247 105 " +
    "Q 258 106 258 116 L 258 135 L 254 134 Q 252 118 236 118 L 188 118 Q 172 118 172 138 L 172 152 " +
    "Q 172 160 164 160 L 120 160 Q 112 160 112 152 L 112 138 Q 112 118 90 118 L 54 118 Q 38 118 36 134 Z";
  // ゆれる部品：中の .or-bounce を、どれも同じ時間で動かす
  function offroadBounce(name, inner) {
    return part(name, '<g class="or-bounce">' + inner + '</g>');
  }
  // 黄色い太いコイルバネ（こげ茶のふちどりの上に黄色を重ねたジグザグ）。x はまん中
  function offroadSpring(x) {
    var d = "M " + x + " 114";   // 上のはし：ボンネットより上に はみ出さない高さ
    for (var i = 0; i < 9; i++) {
      d += " L " + (i % 2 ? x - 13 : x + 13) + " " + (119 + i * 6);
    }
    d += " L " + x + " 168";
    return '<path d="' + d + '" fill="none" stroke-width="10"/>' +
      '<path d="' + d + '" fill="none" stroke="#f7c33c" stroke-width="6"/>';
  }
  // ホイールアーチの縁（車体の切り欠きに沿わせる）
  var OFFROAD_RIMS = "M 37 129 Q 38 118 54 118 L 90 118 Q 112 118 112 138 " +
    "M 172 138 Q 172 118 188 118 L 236 118 Q 252 118 253 129";
  // アーチの中の暗いところ（車体と いっしょに動く。車体より先に描く）
  var OFFROAD_WELLS = "M 38 134 Q 40 112 56 112 L 90 112 Q 112 112 112 140 L 112 152 L 66 146 Q 46 142 38 134 Z " +
    "M 172 140 Q 172 112 194 112 L 234 112 Q 252 112 254 134 Q 246 142 224 146 L 172 152 Z";
  add({
    id: "offroad",
    name: "おふろーどかー",
    color: "teal",
    width: 280,
    tip: { x: 120, y: 48 },   // キャリアの上（横幅の 43%）
    workTime: 700,
    draw: function () {
      var c = TEAL;
      return shadow(142, 122) +
        // アーチの中の暗いところ
        offroadBounce("arch", '<path d="' + OFFROAD_WELLS + '" fill="#333333" stroke="none"/>') +
        // バネと下フレーム（動かない）。車体とタイヤより先に描く
        part("frame",
          offroadSpring(72) + offroadSpring(212) +
          '<rect x="72" y="142" width="140" height="37" rx="6" fill="#6e737a"/>' +
          '<path d="M 112 171 L 172 171" fill="none" stroke="#54585e" stroke-width="4"/>') +
        // 屋根のキャリアと、うしろの予備のタイヤ（車体より先に描いて、つけ根をかくす）
        offroadBounce("rack",
          '<rect x="54" y="56" width="9" height="24" rx="3" fill="#8a8f96"/>' +
          '<rect x="105" y="56" width="9" height="24" rx="3" fill="#8a8f96"/>' +
          '<rect x="156" y="56" width="9" height="24" rx="3" fill="#8a8f96"/>' +
          '<rect x="46" y="50" width="128" height="10" rx="5" fill="#8a8f96"/>') +
        offroadBounce("spare",
          '<rect x="16" y="72" width="28" height="56" rx="11" fill="#4a4a4a"/>' +
          '<path d="M 18 87 L 34 87 M 18 100 L 34 100 M 18 113 L 34 113" fill="none" stroke="#333333" stroke-width="5"/>') +
        offroadBounce("body",
          '<path d="' + OFFROAD_BODY + '" fill="' + c.main + '" stroke="none"/>' +
          '<path d="M 48 72 L 168 72" fill="none" stroke="' + c.light + '" stroke-width="4"/>' +
          '<path d="M 196 109 L 244 110" fill="none" stroke="' + c.light + '" stroke-width="4"/>' +
          '<rect x="116" y="148" width="52" height="8" rx="4" fill="' + c.shade + '" stroke="none"/>' +
          '<path d="' + OFFROAD_BODY + '" fill="none"/>' +
          '<path d="M 97 74 L 97 114 M 145 74 L 145 146" fill="none" stroke-width="1.5"/>' +
          '<rect x="104" y="110" width="13" height="4" rx="2" fill="' + LINE + '" stroke="none"/>' +
          // アーチの縁
          '<path d="' + OFFROAD_RIMS + '" fill="none" stroke-width="12"/>' +
          '<path d="' + OFFROAD_RIMS + '" fill="none" stroke="#6e737a" stroke-width="7"/>' +
          // うしろと前のバンパー
          '<rect x="30" y="121" width="16" height="14" rx="5" fill="#6e737a"/>' +
          '<rect x="250" y="121" width="18" height="14" rx="5" fill="#6e737a"/>') +
        offroadBounce("window",
          '<rect x="46" y="77" width="44" height="27" rx="4" fill="#bfe4f5" stroke-width="2.5"/>' +
          '<rect x="103" y="77" width="36" height="27" rx="4" fill="#bfe4f5" stroke-width="2.5"/>' +
          '<path d="M 151 77 L 169 77 Q 173 77 175 81 L 184 104 L 151 104 Z" fill="#bfe4f5" stroke-width="2.5"/>' +
          '<g fill="none" stroke="#ffffff" stroke-width="4" opacity="0.7">' +
            '<path d="M 56 100 L 68 81"/><path d="M 111 100 L 123 81"/><path d="M 156 100 L 165 83"/>' +
          '</g>') +
        offroadBounce("light",
          '<rect x="249" y="108" width="8" height="10" rx="3" fill="#fff3c4" stroke-width="2"/>' +
          '<rect x="38" y="108" width="6" height="10" rx="2" fill="#e86a5a" stroke-width="2"/>') +
        tractorTire(72, 179, 36, 8, 10, 18) + tractorTire(212, 179, 36, 8, 10, 18);
    },
    css:
      ".kc-offroad.kw-on .or-bounce { animation: kuruma-offroad-bounce 0.7s ease-in-out; }\n" +
      "@keyframes kuruma-offroad-bounce { 0% { transform: translateY(0); } 20% { transform: translateY(4px); }" +
      " 50% { transform: translateY(-10px); } 75% { transform: translateY(2px); } 100% { transform: translateY(0); } }\n",
    // 「ブロン・ボヨン」：力強い低めのエンジン（rumble 76→92→82Hz、1秒に14回ゆれ）のあとに、
    //   低いまるい弾む音（sine 150→220→135Hz）。0.75秒
    //   聞きくらべのページの基準に入るように合わせた大きさ
    sound: function () {
      var S = Kuruma.sound;
      if (!S) return;
      var ctx = S.beginSound(0.75, false);
      if (!ctx) return;
      var t = ctx.currentTime;
      S.rumble(ctx, 76, 92, t, 0.36, 0.475, 900, 14, 0.3, 0.8);          // ブロ
      S.rumble(ctx, 92, 82, t + 0.3, 0.3, 0.43, 900, 14, 0.3, 0.5);      // ン
      S.glide(ctx, "sine", [150, 220, 135], t + 0.47, 0.28, 0.32, 0, 0.04, 0.6);   // ボヨン
    }
  });

  Kuruma.cars = {
    HEIGHT: HEIGHT,
    LAMP_RISE: LAMP_RISE,
    LAMP_HOLD: LAMP_HOLD,
    LAMP_FADE: LAMP_FADE,
    add: add,
    get: function (id) { return defs[id] || null; },
    list: function () { return ids.slice(); },
    create: create,
    // ランプのあるくるまを描くときに使う部品（あとで図鑑に足すくるまでも使えるように）
    parts: { lamp: lampPart, glow: glowPart }
  };
})();
