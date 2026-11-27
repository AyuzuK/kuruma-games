/* =====================================================
   はたらくくるま 共通の部品：指で動かす操作（Kuruma.drag）
   「物を指でつかんで運び、決まった場所に ぴたっと はめる」ためのしくみ。
   くるま・部品など、運ぶ物の中身には しばられない。

   Kuruma.drag.create(オプション) が { add, remove, updateHome, handleDown, settle, cancel, isHolding } を返す。
     ・つかむのは1本の指だけ（pointerId）。window で pointermove・pointerup・pointercancel を受け取る
       （要素に指を固定する仕組みは使わない。絵が持つ箱へ移っても、受け取りが外れないように）
     ・持つ箱は2層：外の箱 ＝ 指の場所（transition なし）、中の箱 ＝ 浮く形
     ・つかんだときの「指と物のずれ」を保って ついてくる。画面の外へ出ない位置で止める
     ・はなしたときの判定の順：さわっただけ → はまる → ちがう（まちがいの枠の中）→ 外

   オプション（時間はミリ秒、大きさは画面の px）
     layer      … 画面全体の fixed の箱（持つ箱を、この中に作る）
     edge       … 左右のはしの あき
     lift       … { scale: 浮いたときの大きさ, up: 上へ上がる量, time: 浮くのにかける時間 }
     tapMove, tapTime … これ未満の動き・時間なら「さわっただけ」
     tapBack    … さわっただけのとき、台に戻る時間
     nearHyst   … 明るい場所を消す境目の ゆとり
     snapTime   … すいこまれる時間
     returnTime … ゆっくり元の台に戻る時間
     reducedFade … 動きを減らす設定：ふわっと消える・出る時間（省略で 150）
     clampWhole … true なら、物の全体が左右の画面の外に出ない位置で止める（省略で false ＝ 物のまん中を edge で止める）
     reduced()  … 動きを減らす設定かを返す関数
     canGrab(data)            … つかんでよいか
     targets(data)            … はめてよい場所の一覧 [{ id, center: {x, y}, radius, rect: {left, top, width, height} }]
     isMissZone(x, y, data)   … そこで はなすと「ちがう」になる場所か
     onGrab(data) / onNear(data, 場所か null) / onSnapStart(data, 場所) / onSnap(data, 場所)
     onMiss(data) / onOutside(data) / onCancel(data)
     onTap(data)      … さわっただけで、台に戻り着いたあと
     onRelease(data)  … はなした・取り消した直後

   使う側の決まり
     ・home は 画面の座標 { left, top, width, height } で、台のまん中にそろえた位置。台には style.width / height を px で書く
     ・itemEl（運ぶ絵の入れ物）は position: absolute。大きさは、ゲームが書く
     ・data.zoom があれば、「台と持っているあいだ、絵を その倍率で大きく見せている」とみなす
       （data.zoomEl は、はまるときに 本当の大きさ（1倍）に戻す箱）
     ・handleDown(e) は、つかめる台なら true（戻る途中の台も true）、空の台・背景・canGrab が否なら false
     ・onSnap の前に、部品は itemEl と持つ箱を ページから外す。見せ続けるなら、ゲームが入れ直す
     ・itemEl の data-state（tray・held・back・snap・placed）と、台の data-empty は、この部品が書く
     ・settle()（画面の大きさが変わったとき）は、onSnap を呼ぶことがある（onTap は呼ばない）

   外に出す名前は window.Kuruma だけ。中身はこの関数の中に閉じこめている。
   ===================================================== */
(function () {
  "use strict";

  var Kuruma = window.Kuruma = window.Kuruma || {};

  var REDUCED_FADE = 150;      // 動きを減らす設定：ふわっと消える・出る時間（reducedFade を省略したとき）

  // ----- 小さな道具 -----
  function div(cls) {
    var d = document.createElement("div");
    if (cls) d.className = cls;
    return d;
  }
  function rm(node) {
    if (node && node.parentNode) node.parentNode.removeChild(node);
  }
  function dist(ax, ay, bx, by) {
    var dx = ax - bx;
    var dy = ay - by;
    return Math.sqrt(dx * dx + dy * dy);
  }

  // ----- 持つ箱の見た目（このファイルが <style> を1回だけ足す） -----
  //   外の箱 ＝ 指の場所（transition なし）／中の箱 ＝ 浮く形／うしろに やわらかい影
  var CSS =
    ".held-outer { position: absolute; left: 0; top: 0; will-change: transform; touch-action: none; }\n" +
    ".held-inner { position: absolute; left: 0; top: 0; width: 100%; height: 100%; transform-origin: 50% 50%; }\n" +
    ".held-shadow { position: absolute; left: 6%; right: 6%; top: calc(100% + 10px); height: 16px; border-radius: 50%;\n" +
    "  background: radial-gradient(closest-side, rgba(70, 45, 20, 0.3), rgba(70, 45, 20, 0));\n" +
    "  opacity: 0; transition: opacity 0.12s ease; }\n" +
    ".held-inner.lifted .held-shadow { opacity: 1; }\n";
  var style = document.createElement("style");
  style.textContent = CSS;
  document.head.appendChild(style);

  function create(o) {
    var reducedFade = o.reducedFade === undefined ? REDUCED_FADE : o.reducedFade;
    var items = [];
    var held = null;           // { it, box, pointerId, dx, dy, sx, sy, t0, moved, near, vx, vy }
    var frame = 0;

    function setState(it, s) {
      it.state = s;
      it.itemEl.setAttribute("data-state", s);
      it.plateEl.setAttribute("data-empty", s === "tray" ? "false" : "true");
    }
    // 絵を台のまん中に置く（台に入れ直すときにも使う）
    function seat(it) {
      var pw = parseFloat(it.plateEl.style.width) || it.home.width;
      var ph = parseFloat(it.plateEl.style.height) || it.home.height;
      it.itemEl.style.left = ((pw - it.home.width) / 2) + "px";
      it.itemEl.style.top = ((ph - it.home.height) / 2) + "px";
      if (it.itemEl.parentNode !== it.plateEl) it.plateEl.appendChild(it.itemEl);
    }
    function find(plateEl) {
      for (var i = 0; i < items.length; i++) {
        if (items[i].plateEl === plateEl) return items[i];
      }
      return null;
    }
    // さわった場所に当たる、台（つかめる四角）を さがす
    function hit(x, y) {
      for (var i = 0; i < items.length; i++) {
        var r = items[i].plateEl.getBoundingClientRect();
        if (r.width > 0 && x >= r.left && x <= r.right && y >= r.top && y <= r.bottom) return items[i];
      }
      return null;
    }

    // ----- 持つ箱を作る：絵を、作り直さずに ここへ移す。移す前の場所に置くので、見た目は動かない -----
    function makeBox(it) {
      var outer = div("held-outer");
      var inner = div("held-inner");
      var shadow = div("held-shadow");
      outer.style.width = it.home.width + "px";
      outer.style.height = it.home.height + "px";
      outer.style.transform = "translate(" + it.home.left + "px," + it.home.top + "px)";
      // 大きく見せている物は、影も その大きさに合わせる
      var z = it.data.zoom || 1;
      shadow.style.width = (it.home.width * z * 0.88) + "px";
      shadow.style.left = ((it.home.width - it.home.width * z * 0.88) / 2) + "px";
      shadow.style.right = "auto";
      shadow.style.top = (it.home.height * (1 + (z - 1) / 2) + 10) + "px";
      inner.appendChild(shadow);
      it.itemEl.style.left = "0px";
      it.itemEl.style.top = "0px";
      inner.appendChild(it.itemEl);
      outer.appendChild(inner);
      o.layer.appendChild(outer);
      return { outer: outer, inner: inner, shadow: shadow };
    }
    // 少し大きく・少し上へ浮く（動きを減らす設定でも、形は同じ。すぐ その形にする）
    function lift(b) {
      var tf = "translateY(" + (-o.lift.up) + "px) scale(" + o.lift.scale + ")";
      if (o.reduced()) {
        b.inner.style.transition = "none";
        b.shadow.style.transition = "none";
        b.inner.style.transform = tf;
      } else {
        b.inner.style.transition = "transform " + o.lift.time + "ms ease-out";
        void b.inner.offsetWidth;
        b.inner.style.transform = tf;
      }
      b.inner.classList.add("lifted");
    }

    // ----- 指の場所 → 見えている物のまん中（はしで止める） -----
    function visibleCenter(h, fx, fy) {
      var W = window.innerWidth;
      var H = window.innerHeight;
      var zoom = h.it.data.zoom || 1;
      var halfH = h.it.home.height * zoom * o.lift.scale / 2;
      // 左右：clampWhole のときは、物の全体が画面の中に残る あきにする
      var side = o.edge;
      if (o.clampWhole) side = Math.max(o.edge, h.it.home.width * zoom * o.lift.scale / 2);
      var vx = fx + h.dx;
      var vy = fy + h.dy - o.lift.up;
      vx = Math.max(side, Math.min(vx, W - side));
      vy = Math.max(halfH, Math.min(vy, H - halfH));
      return { x: vx, y: vy };
    }
    function writeBox() {
      frame = 0;
      if (!held) return;
      var it = held.it;
      held.box.outer.style.transform = "translate(" +
        (held.vx - it.home.width / 2) + "px," + (held.vy + o.lift.up - it.home.height / 2) + "px)";
    }
    function flush() {
      if (frame) {
        cancelAnimationFrame(frame);
        frame = 0;
      }
      writeBox();
    }

    // ----- 近づいたとき：いちばん近い空いた場所を、いつも1つだけ明るくする -----
    function updateNear() {
      var h = held;
      var list = o.targets(h.it.data);
      var best = null;
      var bestD = Infinity;
      var now = null;
      var nowD = Infinity;
      for (var i = 0; i < list.length; i++) {
        var t = list[i];
        var d = dist(h.vx, h.vy, t.center.x, t.center.y);
        if (h.near && t.id === h.near.id) { now = t; nowD = d; }
        if (d <= t.radius && d < bestD) { best = t; bestD = d; }
      }
      var next;
      if (best) {
        // もっと近い別の場所が R の中に入ったら、すぐ切りかえる
        next = (now && nowD <= bestD) ? now : best;
      } else if (now) {
        // どの場所も R の外：いまの場所から R ＋ ゆとり をこえたら消す（境目で ちらつかない）
        next = nowD <= now.radius + o.nearHyst ? now : null;
      } else {
        next = null;
      }
      var changed = (next ? next.id : null) !== (h.near ? h.near.id : null);
      h.near = next;
      if (changed) o.onNear(h.it.data, next);
    }

    // ----- つかむ -----
    function grab(it, e) {
      var b = makeBox(it);
      var cx = it.home.left + it.home.width / 2;
      var cy = it.home.top + it.home.height / 2;
      held = {
        it: it, box: b, pointerId: e.pointerId,
        dx: cx - e.clientX, dy: cy - e.clientY,      // 指と物のまん中の ずれ（ずれを保って ついてくる）
        sx: e.clientX, sy: e.clientY, t0: Date.now(),
        moved: false, near: null,
        vx: cx, vy: cy - o.lift.up
      };
      setState(it, "held");
      lift(b);
      watch(true);
      o.onGrab(it.data);
    }

    // ----- window で受け取る（持っているあいだだけ） -----
    function onMove(e) {
      if (!held || e.pointerId !== held.pointerId) return;
      // マウスで、ボタンをもう はなしているとき（window の外ではなして、知らせが来なかった）は、静かに戻す
      if (e.pointerType === "mouse" && e.buttons === 0) { cancel(); return; }
      var h = held;
      var p = visibleCenter(h, e.clientX, e.clientY);
      h.vx = p.x;
      h.vy = p.y;
      if (!h.moved && dist(e.clientX, e.clientY, h.sx, h.sy) >= o.tapMove) h.moved = true;
      if (!frame) frame = requestAnimationFrame(writeBox);   // 1コマに1回だけ書く
      if (h.moved) updateNear();                            // 判定は、ドラッグが始まってから
    }
    function onUp(e) {
      if (!held || e.pointerId !== held.pointerId) return;
      if (e.pointerType === "mouse" && e.button !== 0) return;
      release();
    }
    function onCancelEvent(e) {
      if (held && e.pointerId === held.pointerId) cancel();
    }
    function onAnyCancel() { cancel(); }
    function onVisibility() { if (document.hidden) cancel(); }
    function watch(on) {
      var m = on ? "addEventListener" : "removeEventListener";
      window[m]("pointermove", onMove);
      window[m]("pointerup", onUp);
      window[m]("pointercancel", onCancelEvent);
      window[m]("blur", onAnyCancel);
      window[m]("pagehide", onAnyCancel);
      document[m]("visibilitychange", onVisibility);
    }

    // ----- はなしたとき：さわっただけ → はまる → ちがう → 外 の順に調べる -----
    function release() {
      var h = held;
      flush();
      var it = h.it;
      var data = it.data;
      var tapLike = !h.moved && (Date.now() - h.t0) < o.tapTime;
      var tg = null;
      if (!tapLike && h.near) {
        // 場所が まだ空いているか確かめる（ほかの物が すいこまれていたら、はまらない）
        var list = o.targets(data);
        for (var i = 0; i < list.length; i++) {
          if (list[i].id === h.near.id) tg = list[i];
        }
      }
      watch(false);
      held = null;
      if (tapLike) {
        startReturn(it, h.box, "tap");
      } else if (tg) {
        startSnap(it, h.box, tg);
      } else {
        if (h.near) o.onNear(data, null);
        if (o.isMissZone(h.vx, h.vy, data)) o.onMiss(data);
        else o.onOutside(data);
        startReturn(it, h.box, "back");
      }
      o.onRelease(data);
    }

    // ----- 台へ戻る -----
    function finishReturn(it) {
      var back = it.back;
      it.back = null;
      clearTimeout(it.timer);
      it.timer = null;
      seat(it);                          // 絵を台へ戻してから、持つ箱を外す
      if (back) rm(back.box.outer);
      it.itemEl.style.opacity = "";
      it.itemEl.style.transition = "";
      setState(it, "tray");
    }
    function startReturn(it, b, style) {
      clearTimeout(it.timer);
      it.back = { box: b };
      setState(it, "back");
      var tapped = style === "tap";
      if (o.reduced()) {
        if (tapped) {                    // すぐ台に戻す。ぴょん はしない
          finishReturn(it);
          o.onTap(it.data);
          return;
        }
        // その場で ふわっと消え、台の上に ふわっと出る（reducedFade ずつ）
        b.outer.style.transition = "opacity " + reducedFade + "ms linear";
        b.outer.style.opacity = "0";
        it.timer = setTimeout(function () {
          finishReturn(it);
          setState(it, "back");
          it.itemEl.style.opacity = "0";
          void it.itemEl.offsetWidth;
          it.itemEl.style.transition = "opacity " + reducedFade + "ms linear";
          it.itemEl.style.opacity = "1";
          it.timer = setTimeout(function () {
            it.timer = null;
            it.itemEl.style.transition = "";
            it.itemEl.style.opacity = "";
            setState(it, "tray");
          }, reducedFade);
        }, reducedFade);
        return;
      }
      var ms = tapped ? o.tapBack : o.returnTime;
      var ease = tapped ? "ease-out" : "cubic-bezier(0.34, 1.4, 0.64, 1)";
      b.shadow.style.opacity = "0";
      b.outer.style.transition = "transform " + ms + "ms " + ease;
      b.inner.style.transition = "transform " + ms + "ms " + ease;
      void b.outer.offsetWidth;
      b.outer.style.transform = "translate(" + it.home.left + "px," + it.home.top + "px)";
      b.inner.style.transform = "translateY(0px) scale(1)";
      it.timer = setTimeout(function () {
        finishReturn(it);
        if (tapped) o.onTap(it.data);
      }, ms);
    }

    // ----- すいこまれる（ぴたっ） -----
    function startSnap(it, b, tg) {
      clearTimeout(it.timer);
      setState(it, "snap");
      it.snap = { box: b, target: tg };
      o.onSnapStart(it.data, tg);        // ここで その場所を「すいこみ中」にして、候補から外す
      if (o.reduced()) {
        // 動かさない。ふわっと消えて、消えた時刻に「はまった」にする
        b.outer.style.transition = "opacity " + reducedFade + "ms linear";
        b.outer.style.opacity = "0";
        it.timer = setTimeout(function () { finishSnap(it); }, reducedFade);
        return;
      }
      var r = tg.rect;
      var x = r.left + (r.width - it.home.width) / 2;
      var y = r.top + (r.height - it.home.height) / 2;
      var ease = "transform " + o.snapTime + "ms ease-out";
      b.shadow.style.opacity = "0";
      b.outer.style.transition = ease;
      b.inner.style.transition = ease;
      void b.outer.offsetWidth;
      b.outer.style.transform = "translate(" + x + "px," + y + "px)";
      b.inner.style.transform = "translateY(0px) scale(1)";
      var zEl = it.data.zoomEl;          // 大きく見せていた物は、はめる場所と同じ本当の大きさに戻る
      if (zEl && it.data.zoom !== 1) {
        zEl.style.transition = ease;
        zEl.style.transform = "scale(1)";
      }
      it.timer = setTimeout(function () { finishSnap(it); }, o.snapTime);
    }
    function finishSnap(it) {
      clearTimeout(it.timer);
      it.timer = null;
      var s = it.snap;
      if (!s) return;
      it.snap = null;
      rm(it.itemEl);                     // 持つ箱の絵を、ページから外す（台は からっぽで残る）
      rm(s.box.outer);
      setState(it, "placed");
      o.onSnap(it.data, s.target);       // ここが「はまった時刻」
    }

    // ----- 取り消し：音なし・数えずに、静かに戻す -----
    function cancel() {
      if (!held) return;
      if (o.reduced()) { quietNow(); return; }   // 動きを減らす設定：すぐ台に戻す
      var h = held;
      flush();
      watch(false);
      held = null;
      if (h.near) o.onNear(h.it.data, null);
      o.onCancel(h.it.data);
      startReturn(h.it, h.box, "back");
      o.onRelease(h.it.data);
    }
    // すぐ戻す（動きなし）
    function quietNow() {
      if (!held) return;
      var h = held;
      if (frame) {
        cancelAnimationFrame(frame);
        frame = 0;
      }
      watch(false);
      held = null;
      if (h.near) o.onNear(h.it.data, null);
      var it = h.it;
      clearTimeout(it.timer);
      seat(it);
      rm(h.box.outer);
      setState(it, "tray");
      o.onCancel(it.data);
      o.onRelease(it.data);
    }

    // ----- 画面の大きさが変わったとき：動きなしで、すぐ そろえる（場面は進めない） -----
    function settle() {
      quietNow();
      for (var i = 0; i < items.length; i++) {
        var it = items[i];
        if (it.state === "back") {
          if (it.back && it.back.box) it.back.box.outer.style.transition = "none";
          finishReturn(it);              // 戻る途中 → すぐ台へ（つかめない時間も終わり）
        } else if (it.state === "snap") {
          finishSnap(it);                // すいこみ中 → すぐ はめる
        }
      }
    }

    return {
      // 台（つかめる四角）・運ぶ絵・台の中の置き場所 を登録する
      add: function (plateEl, itemEl, home, data) {
        var it = { plateEl: plateEl, itemEl: itemEl, home: home, data: data, state: "tray", timer: null, snap: null, back: null };
        items.push(it);
        setState(it, "tray");
        seat(it);
        return it;
      },
      remove: function (plateEl) {
        var it = find(plateEl);
        if (!it) return;
        if (held && held.it === it) {
          watch(false);
          if (frame) { cancelAnimationFrame(frame); frame = 0; }
          rm(held.box.outer);
          held = null;
        }
        clearTimeout(it.timer);
        if (it.snap) rm(it.snap.box.outer);
        if (it.back) rm(it.back.box.outer);
        items.splice(items.indexOf(it), 1);
      },
      updateHome: function (plateEl, home) {
        var it = find(plateEl);
        if (!it) return;
        it.home = home;
        if (it.state === "tray") seat(it);
      },
      // さわった瞬間に、ゲームの onTap から最初に渡す。台に当たれば true、当たらなければ false
      handleDown: function (e) {
        // 前の指のつづき（pointerup）が来なかったとき：どこをさわっても、すぐ戻す
        // （2本目の指は、共通の部品の onTap で除かれているので、ここには来ない）
        if (held && held.pointerId !== e.pointerId) quietNow();
        var it = hit(e.clientX, e.clientY);
        if (!it) return false;
        if (held) return true;           // 同じ指の、重なった知らせ
        if (it.state === "back") return true;     // 戻る途中の台：何も起きない
        if (it.state !== "tray") return false;    // からっぽの台は、背景と同じ
        if (!o.canGrab(it.data)) return false;
        grab(it, e);
        return true;
      },
      settle: settle,
      cancel: cancel,
      isHolding: function () { return !!held; }
    };
  }

  Kuruma.drag = { create: create };
})();
