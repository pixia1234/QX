(function () {
  function runtime() {
    "use strict";

    var STATE_KEY = "alipay_points_qx_state_v1";
    var BOOT_FLAG = "__ALIPAY_POINTS_QX_BOOTED__";
    var LOG_LIMIT = 80;
    var MAX_TASKS = 25;
    var MAX_HOME_POINTS = 20;
    var MAX_RUNTIME_MS = 10 * 60 * 1000;
    var HOME_CHANNEL = "homepage_feeds";
    var HOME_POINT_STYLE = "DOWNWARD_POINT";
    var MEMBER_POINT_CHANNEL = "MEMBERPOINT";
    var SCRIPT_VERSION = "2026-12-28.5";

    var API = {
      CALENDAR: "com.alipay.amic.biz.rpc.signin.h5.queryMemberSigninCalendar",
      SIGNIN: "com.alipay.amic.biz.rpc.signin.h5.memberSignin",
      SIGN_PAGE_TASKS: "com.alipay.amic.memtask.h5.MemTaskListQueryFacade.signPageTaskList",
      ALL_STATUS_TASKS: "com.alipay.amic.memtask.h5.MemTaskListQueryFacade.queryAllStatusTaskList",
      TASK_DETAIL: "com.alipay.amic.memtask.h5.MemTaskListQueryFacade.querySingleTaskProcessDetail",
      AWARD_STATUS: "com.alipay.amic.memtask.h5.MemTaskListQueryFacade.queryTaskAwardStatus",
      APPLY_TASK: "com.alipay.amic.memtask.h5.MemTaskManagerFacade.applyTask",
      BATCH_APPLY_TASK: "com.alipay.amic.memtask.h5.MemTaskManagerFacade.batchApplyTask",
      EXECUTE_TASK: "com.alipay.amic.memtask.h5.MemTaskManagerFacade.executeTask",
      HOME_QUERY_TASK_LIST: "com.alipay.alipaymember.biz.rpc.membertask.h5.queryTaskList",
      HOME_APPLY_TASK: "com.alipay.alipaymember.biz.rpc.membertask.h5.applyTask",
      HOME_COMPLETE_TASK: "com.alipay.alipaymember.biz.rpc.membertask.h5.completeTask",
      MEMBER_POINT_AWARD: "com.alipay.alipaymember.biz.rpc.membertask.h5.award"
    };

    var running = false;
    var runStart = 0;
    var logs = [];
    var ui = { root: null, logEl: null, statusEl: null, buttonEl: null, collapsed: false };

    function copy(dst, src) {
      if (!src || typeof src !== "object") return dst;
      for (var k in src) {
        if (Object.prototype.hasOwnProperty.call(src, k)) dst[k] = src[k];
      }
      return dst;
    }

    function sleep(ms) {
      if (window.__ALIPAY_POINTS_QX_TEST__) {
        if (Array.isArray(window.__ALIPAY_POINTS_QX_SLEEPS__)) window.__ALIPAY_POINTS_QX_SLEEPS__.push(ms);
        return Promise.resolve();
      }
      return new Promise(function (resolve) {
        setTimeout(resolve, ms);
      });
    }

    function parseQuery(search) {
      var out = {};
      if (!search) return out;
      var s = String(search);
      if (s.charAt(0) === "?") s = s.slice(1);
      var parts = s.split("&");
      for (var i = 0; i < parts.length; i++) {
        var part = parts[i];
        if (!part) continue;
        var eq = part.indexOf("=");
        var k = eq >= 0 ? part.slice(0, eq) : part;
        var v = eq >= 0 ? part.slice(eq + 1) : "";
        try { k = decodeURIComponent(k.replace(/\+/g, " ")); } catch (e) {}
        try { v = decodeURIComponent(v.replace(/\+/g, " ")); } catch (e2) {}
        if (out[k] === undefined) out[k] = v;
        else if (Array.isArray(out[k])) out[k].push(v);
        else out[k] = [out[k], v];
      }
      return out;
    }

    function first(v) {
      if (Array.isArray(v)) return v.length ? v[0] : "";
      return v === undefined || v === null ? "" : v;
    }

    function urlParam(name) {
      var q = parseQuery(window.location && window.location.search ? window.location.search : "");
      return String(first(q[name]) || "");
    }

    function pageKind() {
      var path = "";
      try { path = String(window.location && window.location.pathname || ""); } catch (e) {}
      return path.indexOf("/home-page.html") !== -1 ? "home" : "signin";
    }

    function newState(today) {
      return {
        date: today,
        autoRan: false,
        homeAutoRan: false,
        tasks: {},
        signIn: null,
        homeFindPoint: null,
        homeTasks: null,
        memberPoint: null,
        lastRunAt: 0,
        homeLastRunAt: 0
      };
    }

    function parseStartupInvite(params) {
      var out = { inviterUserId: "", chInfo: "" };
      if (!params || typeof params !== "object") return out;
      if (params.inviterUserId) out.inviterUserId = String(first(params.inviterUserId));
      if (params.chInfo) out.chInfo = String(first(params.chInfo));
      var rawQuery = params.query;
      if (!rawQuery) rawQuery = urlParam("query");
      var queryObj = rawQuery && typeof rawQuery === "object" ? rawQuery : parseQuery(String(rawQuery || ""));
      var share = queryObj.shareParams || queryObj.share_params;
      var shareObj = share && typeof share === "object" ? share : parseQuery(String(share || ""));
      if (shareObj.inviterUserId) out.inviterUserId = String(first(shareObj.inviterUserId));
      if (shareObj.inviter_user_id) out.inviterUserId = String(first(shareObj.inviter_user_id));
      if (shareObj.chInfo) out.chInfo = String(first(shareObj.chInfo));
      return out;
    }

    function getStartupParamsSafe() {
      var bridge = window.AlipayJSBridge || window.__MOCK_ALIPAY_JSBRIDGE__;
      if (bridge && bridge.startupParams && typeof bridge.startupParams === "object") {
        return Promise.resolve(bridge.startupParams);
      }
      if (!bridge || typeof bridge.call !== "function") return Promise.resolve({});
      return new Promise(function (resolve) {
        var settled = false;
        var timer = setTimeout(function () {
          if (!settled) {
            settled = true;
            resolve({});
          }
        }, 1000);
        function finish(res) {
          if (settled) return;
          settled = true;
          clearTimeout(timer);
          resolve(res && typeof res === "object" ? res : {});
        }
        try {
          bridge.call("getStartupParams", {
            key: ["record_id", "query", "shareInviteSceneId", "inviteDate", "chInfo", "inviterUserId"]
          }, finish);
        } catch (e) {
          finish({});
        }
      });
    }

    function getHomeUserId() {
      try {
        var raw = window.localStorage && window.localStorage.getItem("_member_homePage_userInfo");
        if (raw) {
          var obj = JSON.parse(raw);
          if (obj && obj.userId && String(obj.userId) !== "2088xx") return Promise.resolve(String(obj.userId));
        }
      } catch (e) {}
      var bridge = window.AlipayJSBridge || window.__MOCK_ALIPAY_JSBRIDGE__;
      if (!bridge || typeof bridge.call !== "function") return Promise.resolve("");
      return new Promise(function (resolve) {
        var settled = false;
        var timer = setTimeout(function () {
          if (!settled) {
            settled = true;
            resolve("");
          }
        }, 1500);
        function finish(res) {
          if (settled) return;
          settled = true;
          clearTimeout(timer);
          var uid = "";
          if (res && typeof res === "object") {
            uid = res.userId || res.user_id || (res.resultData && res.resultData.userId) || (res.result && res.result.userId) || "";
          }
          resolve(uid ? String(uid) : "");
        }
        try { bridge.call("getUserInfo", {}, finish); } catch (e) { finish(null); }
      });
    }

    function toMillis(v) {
      if (v instanceof Date) return v.getTime();
      if (typeof v === "number") return v < 1e12 ? v * 1000 : v;
      if (typeof v === "string") {
        var s = v.trim();
        if (!s) return NaN;
        if (/^\d+$/.test(s)) return toMillis(Number(s));
        var t = Date.parse(s);
        if (!isNaN(t)) return t;
      }
      return NaN;
    }

    function beijingDate(v) {
      var ms = v === undefined ? Date.now() : toMillis(v);
      if (!isFinite(ms)) ms = Date.now();
      return new Date(ms + 8 * 3600 * 1000).toISOString().slice(0, 10);
    }

    function beijingCompactDate(v) {
      return beijingDate(v).replace(/-/g, "");
    }

    function beijingTime() {
      return new Date(Date.now() + 8 * 3600 * 1000).toISOString().slice(11, 19);
    }

    function uuid() {
      if (window.crypto && typeof window.crypto.randomUUID === "function") {
        try { return window.crypto.randomUUID(); } catch (e) {}
      }
      return "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g, function (c) {
        var r = (16 * Math.random()) | 0;
        var v = c === "x" ? r : (r & 0x3) | 0x8;
        return v.toString(16);
      });
    }

    function nonEmpty(v) {
      if (v === undefined || v === null) return false;
      if (typeof v === "string") return v.trim() !== "";
      if (typeof v === "object") return Object.keys(v).length > 0;
      return !!v;
    }

    function isPlainObject(v) {
      return !!v && typeof v === "object" && !Array.isArray(v);
    }

    function parseMaybeJson(v) {
      if (typeof v !== "string") return v;
      var s = v.trim();
      if (!s || (s.charAt(0) !== "{" && s.charAt(0) !== "[")) return v;
      try { return JSON.parse(s); } catch (e) { return v; }
    }

    function normalizeResponse(raw) {
      var res = raw;
      if (typeof res === "string") {
        try { res = JSON.parse(res); } catch (e) { return { success: false, error: "invalid-json", raw: raw }; }
      }
      if (!res || typeof res !== "object") return { success: false, error: "empty-response", raw: res };
      var guard = 0;
      var seen = [];
      while (isPlainObject(res) && res.resData !== undefined && res.resData !== null && guard < 6) {
        var next = parseMaybeJson(res.resData);
        if (!next || typeof next !== "object" || seen.indexOf(next) !== -1) break;
        seen.push(res);
        res = next;
        guard++;
      }
      return res;
    }

    function responseSuccess(res) {
      if (!res || typeof res !== "object") return false;
      if (res.success === false) return false;
      if (res.success === true) return true;
      if (res.error !== undefined && res.error !== null) {
        var err = String(res.error);
        if (err !== "" && err !== "0" && err !== "false") return false;
      }
      if (res.resultCode !== undefined && res.resultCode !== null) {
        var rc = String(res.resultCode);
        if (rc !== "" && rc !== "0" && rc !== "200" && rc.toUpperCase() !== "SUCCESS") return false;
      }
      return true;
    }

    function errorMessage(res) {
      if (!res || typeof res !== "object") return String(res || "unknown");
      var msg = res.resultDesc || res.errorMessage || res.message || res.errorMsg || res.resultView || res.error || res.code || res.resultCode;
      if (msg && typeof msg === "object") {
        try { return JSON.stringify(msg); } catch (e) { return String(msg); }
      }
      return msg ? String(msg) : "unknown";
    }

    function hasBusinessData(obj) {
      if (!isPlainObject(obj)) return false;
      var keys = [
        "availableTaskConfigList",
        "availableTaskProcessList",
        "availableTaskProcess",
        "taskProcessVO",
        "taskProcessVOList",
        "categoryTaskList",
        "pureTaskList",
        "topTask",
        "alipayGrowthTaskList",
        "currentSigninStatus",
        "hasSignIn",
        "monthSigninRecords",
        "weekSigninRecords",
        "flexibleSigninRecords",
        "sessionId",
        "taskConfigId",
        "taskProcessId",
        "signinPoint"
      ];
      for (var i = 0; i < keys.length; i++) {
        if (Object.prototype.hasOwnProperty.call(obj, keys[i])) return true;
      }
      return false;
    }

    function getResultData(res) {
      var current = parseMaybeJson(res);
      if (!current || typeof current !== "object") return {};
      var wrappers = ["resultData", "resData", "data"];
      var seen = [];
      for (var depth = 0; depth < 8; depth++) {
        if (!isPlainObject(current) || hasBusinessData(current)) break;
        var next = null;
        for (var i = 0; i < wrappers.length; i++) {
          var cand = parseMaybeJson(current[wrappers[i]]);
          if (isPlainObject(cand) && Object.keys(cand).length > 0) {
            next = cand;
            break;
          }
        }
        if (!next || seen.indexOf(next) !== -1) break;
        seen.push(current);
        current = next;
      }
      return current && typeof current === "object" ? current : {};
    }

    function mergeSourcePassMap(payload) {
      var q = parseQuery(window.location && window.location.search ? window.location.search : "");
      var sourceMap = {};
      var rawMap = first(q.sourcePassMap);
      if (rawMap) {
        try {
          var parsed = JSON.parse(rawMap);
          if (parsed && typeof parsed === "object") copy(sourceMap, parsed);
        } catch (e) {}
      }
      if (q.passInfo !== undefined) sourceMap.passInfo = first(q.passInfo);
      if (payload && payload.sourcePassMap && typeof payload.sourcePassMap === "object") {
        copy(sourceMap, payload.sourcePassMap);
      }
      sourceMap.source = String(first(q.source) || "");
      sourceMap.innerSource = String(first(q.innerSource) || "");
      sourceMap.unid = String(first(q.unid) || "");
      var out = {};
      copy(out, payload || {});
      out.sourcePassMap = sourceMap;
      return out;
    }

    function bridgeCall(name, params, timeoutMs) {
      timeoutMs = timeoutMs || 30000;
      return new Promise(function (resolve, reject) {
        var settled = false;
        var timer = setTimeout(function () {
          if (!settled) {
            settled = true;
            reject(new Error("RPC 超时: " + name));
          }
        }, timeoutMs);
        function finish(res) {
          if (settled) return;
          settled = true;
          clearTimeout(timer);
          resolve(res);
        }
        function fail(err) {
          if (settled) return;
          settled = true;
          clearTimeout(timer);
          reject(err);
        }
        try {
          var bridge = window.AlipayJSBridge || window.__MOCK_ALIPAY_JSBRIDGE__;
          if (!bridge || typeof bridge.call !== "function") {
            fail(new Error("AlipayJSBridge 不可用"));
            return;
          }
          var ret = bridge.call(name, params, finish);
          if (ret && typeof ret.then === "function") {
            ret.then(finish, fail);
          }
        } catch (e) {
          fail(e);
        }
      });
    }

    function rpc(operationType, payload) {
      var merged = mergeSourcePassMap(payload || {});
      return bridgeCall("rpc", {
        operationType: operationType,
        requestData: [merged],
        getResponse: true,
        disableLimitView: true
      }, 30000).then(normalizeResponse);
    }

    function isSignedToday(res) {
      var d = getResultData(res);
      if (!d || typeof d !== "object") return false;
      if (d.currentSigninStatus === true || d.hasSignIn === true) return true;
      if (d.currentSigninStatus === false || d.hasSignIn === false) return false;
      var base = Number(d.currentDate) || Date.now();
      var latest = Number(d.latestSignInDt);
      if (latest > 0 && beijingDate(latest) === beijingDate(base)) return true;
      var records = d.monthSigninRecords || d.weekSigninRecords || d.flexibleSigninRecords || [];
      if (Array.isArray(records)) {
        var today = beijingDate(base);
        for (var i = 0; i < records.length; i++) {
          var r = records[i];
          if (!r || typeof r !== "object") continue;
          var rd = r.signinDate || r.date || r.day;
          if (rd && beijingDate(rd) === today) {
            if (r.signinStatus === true || r.signed === true || r.status === "SIGNED" || r.status === "COMPLETE" || r.status === "AWARDED") return true;
          }
        }
      }
      return false;
    }

    function doSignIn() {
      return getStartupParamsSafe().then(function (startup) {
        var invite = parseStartupInvite(startup);
        var invitorUserId = urlParam("inviterUserId") || invite.inviterUserId || "";
        var chInfo = urlParam("chInfo") || invite.chInfo || "";
        var calPayload = {
          autoSignIn: true,
          invitorUserId: invitorUserId,
          sceneCode: "QUERY",
          chInfo: chInfo
        };
        log("查询签到日历...");
        return rpc(API.CALENDAR, calPayload).then(function (cal) {
          if (!responseSuccess(cal)) {
            log("签到日历查询失败: " + errorMessage(cal));
            return { status: "failed", message: errorMessage(cal) };
          }
          if (isSignedToday(cal)) {
            log("今日已签到");
            return { status: "already", message: "今日已签到" };
          }
          log("执行签到...");
          return rpc(API.SIGNIN, { invitorUserId: invitorUserId, sceneCode: "MANUAL" }).then(function (sign) {
            if (!responseSuccess(sign)) {
              var msg = errorMessage(sign);
              log("签到失败: " + msg);
              return { status: "failed", message: msg };
            }
            var data = getResultData(sign);
            var points = data.signinPoint || data.point || "";
            log("签到成功" + (points ? "，积分+" + points : ""));
            return rpc(API.CALENDAR, calPayload).then(function (cal2) {
              if (responseSuccess(cal2) && isSignedToday(cal2)) {
                log("签到日历已刷新为已签到");
              } else {
                log("签到日历刷新未确认，请留意页面");
              }
              return { status: "done", message: "签到成功" + (points ? " +" + points : "") };
            }).catch(function (e) {
              log("刷新签到日历异常: " + e.message);
              return { status: "done", message: "签到成功" };
            });
          });
        });
      }).catch(function (e) {
        log("签到流程异常: " + e.message);
        return { status: "failed", message: e.message };
      });
    }

    function parseTargetBusiness(task) {
      var tb = task && task.targetBusiness;
      if (!Array.isArray(tb) || !tb.length || typeof tb[0] !== "string") return null;
      var parts = tb[0].split("#");
      var rawSubType = parts[1] || "";
      return {
        raw: tb[0],
        bizType: parts[0] || "",
        rawSubType: rawSubType,
        bizSubType: rawSubType === "15S" ? "15S" : "UNLIMITED",
        bizParam: parts[2] || ""
      };
    }

    function isSafeBrowseTask(task) {
      if (!task || typeof task !== "object") return { ok: false, reason: "invalid" };
      var cfg = task.simpleTaskConfig;
      if (!cfg || typeof cfg !== "object") return { ok: false, reason: "no-simpleTaskConfig" };
      if (!cfg.configId) return { ok: false, reason: "no-configId" };
      if (task.adTask === true || task.adVideoTask === true) return { ok: false, reason: "ad-task" };
      if (task.alimamaTask) return { ok: false, reason: "alimama-task" };
      if (task.adTaskType || cfg.adTaskType) return { ok: false, reason: "adTaskType" };
      if (task.lightsAdExtMap && (nonEmpty(task.lightsAdExtMap.adId) || nonEmpty(task.lightsAdExtMap.taskType))) return { ok: false, reason: "lights-ad" };
      if (cfg.targetDisplayMode === "queueTask") return { ok: false, reason: "queueTask" };
      if (nonEmpty(cfg.deepLinkUrl)) return { ok: false, reason: "deepLinkUrl" };
      if (nonEmpty(cfg.finishAction)) return { ok: false, reason: "finishAction" };
      if (cfg.actionUrl) {
        var actionUrl = String(cfg.actionUrl).trim();
        if (/^(?:javascript|data|vbscript):/i.test(actionUrl)) return { ok: false, reason: "unsafe-actionUrl" };
      }
      var info = parseTargetBusiness(task);
      if (!info) return { ok: false, reason: "no-targetBusiness" };
      if (info.bizType !== "BROWSE") return { ok: false, reason: "bizType:" + info.bizType };
      var browseSeconds = Number(cfg.browseSeconds);
      if (!(browseSeconds > 0)) browseSeconds = 15;
      if (browseSeconds > 120) browseSeconds = 120;
      info.browseSeconds = browseSeconds;
      info.configId = String(cfg.configId);
      info.title = String(cfg.title || cfg.name || cfg.configId);
      return { ok: true, info: info };
    }

    function addTaskItem(items, task, category, growth, source) {
      if (!task || typeof task !== "object") return;
      var cfg = task.simpleTaskConfig || {};
      var key = String(cfg.configId || task.processId || "");
      if (!key) return;
      task.__source = source || "signPage";
      task.__category = category;
      task.__alipayGrowthTask = !!growth;
      items.push({ key: key, task: task });
    }

    function extractTasksFromSignPage(data, source) {
      source = source || "signPage";
      var items = [];
      if (!data || typeof data !== "object") return items;
      addTaskItem(items, data.topTask, "topTask", false, source);
      if (Array.isArray(data.pureTaskList)) {
        for (var i = 0; i < data.pureTaskList.length; i++) addTaskItem(items, data.pureTaskList[i], "pureTaskList", false, source);
      }
      if (Array.isArray(data.categoryTaskList)) {
        for (var j = 0; j < data.categoryTaskList.length; j++) {
          var cat = data.categoryTaskList[j];
          if (!cat || typeof cat !== "object") continue;
          var list = cat.taskProcessVOList;
          if (!Array.isArray(list)) continue;
          for (var k = 0; k < list.length; k++) addTaskItem(items, list[k], "category:" + String(cat.type || ""), false, source);
        }
      }
      if (Array.isArray(data.alipayGrowthTaskList)) {
        for (var m = 0; m < data.alipayGrowthTaskList.length; m++) addTaskItem(items, data.alipayGrowthTaskList[m], "alipayGrowthTaskList", true, source);
      }
      return items;
    }

    function extractNewUserTasks(data) {
      var items = [];
      if (!data || typeof data !== "object" || !Array.isArray(data.categoryTaskList)) return items;
      for (var i = 0; i < data.categoryTaskList.length; i++) {
        var cat = data.categoryTaskList[i];
        if (!cat || typeof cat !== "object") continue;
        var list = cat.taskProcessVOList;
        if (!Array.isArray(list)) continue;
        for (var j = 0; j < list.length; j++) {
          addTaskItem(items, list[j], "newuser:" + String(cat.type || ""), false, "newuser");
        }
      }
      return items;
    }

    function collectSignPageTasks(session) {
      var collected = [];
      var seen = {};
      var sessionId = "";
      var taskTopConfigId = urlParam("taskTopConfigId");
      var taskId = urlParam("deliveryTaskId");
      var previewTime = urlParam("__internal_commom_page_timestamp");
      var stop = false;
      var chain = Promise.resolve();
      for (var pageNo = 1; pageNo <= 5; pageNo++) {
        (function (pageNo) {
          chain = chain.then(function () {
            if (stop) return;
            var payload = {
              source: "antmember",
              spaceCode: "ant_member_xlight_task",
              taskTopConfigId: taskTopConfigId,
              switchNormal: true,
              pageNo: pageNo,
              pageSize: 8,
              session: session,
              sessionId: sessionId
            };
            if (taskId) payload.taskId = taskId;
            if (previewTime) payload.previewTime = previewTime;
            return rpc(API.SIGN_PAGE_TASKS, payload).then(function (res) {
              if (!responseSuccess(res)) {
                log("任务列表第 " + pageNo + " 页失败: " + errorMessage(res));
                stop = true;
                return;
              }
              var data = getResultData(res);
              if (data.sessionId) sessionId = String(data.sessionId);
              var items = extractTasksFromSignPage(data, "signPage");
              var added = 0;
              for (var i = 0; i < items.length; i++) {
                var item = items[i];
                if (seen[item.key]) continue;
                seen[item.key] = true;
                collected.push(item.task);
                added++;
              }
              log("任务列表第 " + pageNo + " 页: " + items.length + " 个，新增 " + added);
              if (added === 0) stop = true;
            }).catch(function (e) {
              log("任务列表第 " + pageNo + " 页异常: " + e.message);
              stop = true;
            });
          });
        })(pageNo);
      }
      return chain.then(function () { return collected; });
    }

    function collectNewUserTasks() {
      return rpc(API.SIGN_PAGE_TASKS, {
        source: "newuser",
        taskTopConfigId: "",
        spaceCode: ""
      }).then(function (res) {
        if (!responseSuccess(res)) {
          log("新人任务查询失败: " + errorMessage(res));
          return [];
        }
        var data = getResultData(res);
        var items = extractNewUserTasks(data);
        var out = [];
        for (var i = 0; i < items.length; i++) out.push(items[i].task);
        log("新人任务: " + out.length + " 个");
        return out;
      }).catch(function (e) {
        log("新人任务查询异常: " + e.message);
        return [];
      });
    }

    function collectFeedsTasks() {
      return rpc(API.ALL_STATUS_TASKS, { source: "signInAd" }).then(function (res) {
        if (!responseSuccess(res)) {
          log("Feeds 任务查询失败: " + errorMessage(res));
          return [];
        }
        var data = getResultData(res);
        var list = Array.isArray(data.taskProcessVOList) ? data.taskProcessVOList : [];
        var out = [];
        for (var i = 0; i < list.length; i++) {
          var t = list[i];
          if (!t || typeof t !== "object") continue;
          t.__source = "feeds";
          t.__category = "feeds";
          t.__alipayGrowthTask = false;
          out.push(t);
        }
        log("Feeds 任务: " + out.length + " 个");
        return out;
      }).catch(function (e) {
        log("Feeds 任务查询异常: " + e.message);
        return [];
      });
    }

    function collectAllTasks() {
      var session = uuid();
      var all = [];
      var seen = {};
      function mergeTasks(list) {
        for (var i = 0; i < list.length; i++) {
          var t = list[i];
          if (!t || typeof t !== "object") continue;
          var cfg = t.simpleTaskConfig || {};
          var source = t.__source || "signPage";
          var rawKey = String(cfg.configId || t.processId || "");
          if (!rawKey) continue;
          var key = source + ":" + rawKey;
          if (seen[key]) {
            var ex = seen[key];
            if (!ex.processId && t.processId) ex.processId = t.processId;
            if ((!ex.status || ex.status === "INIT") && t.status) ex.status = t.status;
            if (t.__alipayGrowthTask) ex.__alipayGrowthTask = true;
            continue;
          }
          seen[key] = t;
          all.push(t);
        }
      }
      return collectSignPageTasks(session).then(function (list) {
        mergeTasks(list);
        return collectNewUserTasks();
      }).then(function (list) {
        mergeTasks(list);
        return collectFeedsTasks();
      }).then(function (list) {
        mergeTasks(list);
        return all;
      });
    }

    function collectHomeTaskWallTasks() {
      var collected = [];
      var seen = {};
      var session = uuid();
      var sessionId = "";
      var taskTopConfigId = urlParam("taskTopConfigId");
      var taskId = urlParam("deliveryTaskId");
      var stop = false;
      var chain = Promise.resolve();
      log("查询会员首页任务墙...");
      for (var pageNo = 1; pageNo <= 3; pageNo++) {
        (function (pageNo) {
          chain = chain.then(function () {
            if (stop) return;
            var payload = {
              source: "index",
              sourceInfo: "index",
              taskTopConfigId: taskTopConfigId,
              switchNormal: true,
              pageNo: pageNo,
              pageSize: 8
            };
            if (taskId) payload.taskId = taskId;
            if (pageNo > 1 || sessionId) {
              payload.session = session;
              payload.sessionId = sessionId;
            }
            return rpc(API.SIGN_PAGE_TASKS, payload).then(function (res) {
              if (!responseSuccess(res)) {
                log("首页任务墙第 " + pageNo + " 页失败: " + errorMessage(res));
                stop = true;
                return;
              }
              var data = getResultData(res);
              if (data.sessionId) sessionId = String(data.sessionId);
              var items = extractTasksFromSignPage(data, "index");
              var added = 0;
              for (var i = 0; i < items.length; i++) {
                var item = items[i];
                if (seen[item.key]) continue;
                seen[item.key] = true;
                collected.push(item.task);
                added++;
              }
              log("首页任务墙第 " + pageNo + " 页: " + items.length + " 个，新增 " + added);
              if (pageNo === 1 && items.length === 0) {
                var keys = data && typeof data === "object" ? Object.keys(data).slice(0, 12) : [];
                log("首页任务墙第 1 页为空: keys=" + (keys.length ? keys.join(",") : "-"));
              }
              if (added === 0) stop = true;
            }).catch(function (e) {
              log("首页任务墙第 " + pageNo + " 页异常: " + e.message);
              stop = true;
            });
          });
        })(pageNo);
      }
      return chain.then(function () { return collected; });
    }

    function isApplySuccess(v) {
      if (v === "SUCCESS" || v === true) return true;
      if (v && typeof v === "object") {
        if (v.success === true || v.result === "SUCCESS" || v.status === "SUCCESS") return true;
      }
      return false;
    }

    function applySingleTask(task, info, attempt) {
      attempt = attempt || 0;
      var payload;
      if (task.__source === "feeds") {
        payload = { taskConfigId: info.configId, pageMark: "adFeeds" };
      } else if (task.__source === "newuser") {
        payload = { taskConfigId: info.configId, source: "newuser" };
      } else {
        payload = {
          taskConfigId: info.configId,
          source: task.__source === "index" ? "index" : "antmember",
          alipayGrowthTask: !!task.__alipayGrowthTask
        };
      }
      return rpc(API.APPLY_TASK, payload).then(function (res) {
        if (!responseSuccess(res)) {
          var err = res && res.originError && res.originError.response ? res.originError.response : res;
          if ((err && err.retriable) && attempt < 1) {
            log("领取可重试，1秒后重试: " + info.title);
            return sleep(1000).then(function () { return applySingleTask(task, info, attempt + 1); });
          }
          log("领取失败 " + info.title + ": " + errorMessage(res));
          return null;
        }
        var data = getResultData(res);
        var vo = data.taskProcessVO || data;
        if (!vo || !vo.processId) {
          log("领取未返回 processId: " + info.title);
          return null;
        }
        var merged = copy({}, task);
        copy(merged, vo);
        merged.__source = task.__source;
        merged.__category = task.__category;
        merged.__alipayGrowthTask = task.__alipayGrowthTask;
        log("已领取 " + info.title + " (processId=" + vo.processId + ")");
        return merged;
      }).catch(function (e) {
        log("领取异常 " + info.title + ": " + e.message);
        return null;
      });
    }

    function prepareFeedsTasks(tasks) {
      var pending = [];
      for (var i = 0; i < tasks.length; i++) {
        var t = tasks[i];
        if (t.__source !== "feeds" || t.status) continue;
        var check = isSafeBrowseTask(t);
        if (check.ok) pending.push(t);
      }
      if (!pending.length) return Promise.resolve();
      var ids = [];
      for (var j = 0; j < pending.length; j++) ids.push(String(pending[j].simpleTaskConfig.configId));
      return rpc(API.BATCH_APPLY_TASK, { taskConfigIdList: ids, pageMark: "adFeeds" }).then(function (res) {
        if (!responseSuccess(res)) {
          log("Feeds 批量领取失败: " + errorMessage(res));
          return;
        }
        var data = getResultData(res);
        var map = data.resultMap || {};
        var failed = [];
        for (var k = 0; k < ids.length; k++) {
          if (isApplySuccess(map[ids[k]])) {
            log("Feeds 已领取 " + ids[k]);
          } else {
            log("Feeds 领取失败 " + ids[k] + ": " + String(map[ids[k]]));
            failed.push(ids[k]);
          }
        }
        if (!failed.length) return;
        var chain = Promise.resolve();
        for (var m = 0; m < pending.length; m++) {
          (function (task) {
            if (failed.indexOf(String(task.simpleTaskConfig.configId)) === -1) return;
            chain = chain.then(function () {
              var check = isSafeBrowseTask(task);
              if (!check.ok) return;
              return applySingleTask(task, check.info, 0).then(function (applied) {
                if (applied && applied.processId) {
                  task.processId = applied.processId;
                  if (applied.status) task.status = applied.status;
                }
              });
            });
          })(pending[m]);
        }
        return chain;
      }).catch(function (e) {
        log("Feeds 批量领取异常: " + e.message);
      });
    }

    function refreshFeedsTasks(tasks) {
      var hasFeeds = false;
      for (var i = 0; i < tasks.length; i++) {
        if (tasks[i].__source === "feeds") {
          hasFeeds = true;
          break;
        }
      }
      if (!hasFeeds) return Promise.resolve();
      return rpc(API.ALL_STATUS_TASKS, { source: "signInAd" }).then(function (res) {
        if (!responseSuccess(res)) return;
        var data = getResultData(res);
        var list = Array.isArray(data.taskProcessVOList) ? data.taskProcessVOList : [];
        var byKey = {};
        for (var j = 0; j < list.length; j++) {
          var t = list[j];
          if (!t || typeof t !== "object") continue;
          var cfg = t.simpleTaskConfig || {};
          var key = String(cfg.configId || t.processId || "");
          if (key) byKey[key] = t;
        }
        for (var k = 0; k < tasks.length; k++) {
          var ft = tasks[k];
          if (ft.__source !== "feeds") continue;
          var fcfg = ft.simpleTaskConfig || {};
          var fkey = String(fcfg.configId || ft.processId || "");
          var updated = byKey[fkey];
          if (!updated) continue;
          if (updated.processId) ft.processId = updated.processId;
          if (updated.status) ft.status = updated.status;
        }
      }).catch(function () {});
    }

    function pickTaskProcess(data) {
      if (!data || typeof data !== "object") return null;
      if (data.taskProcessVO && typeof data.taskProcessVO === "object") return data.taskProcessVO;
      if (data.availableTaskProcess && typeof data.availableTaskProcess === "object") return data.availableTaskProcess;
      if (Array.isArray(data.availableTaskProcessList) && data.availableTaskProcessList.length && data.availableTaskProcessList[0] && typeof data.availableTaskProcessList[0] === "object") return data.availableTaskProcessList[0];
      if (data.newTaskProcess && typeof data.newTaskProcess === "object") return data.newTaskProcess;
      if (Array.isArray(data.availableTaskConfigList) && data.availableTaskConfigList.length && data.availableTaskConfigList[0] && typeof data.availableTaskConfigList[0] === "object") return data.availableTaskConfigList[0];
      if (data.processId || data.status) return data;
      return null;
    }

    function taskProcessStatus(vo, data) {
      if (vo && vo.status) return String(vo.status);
      if (vo && vo.extendInfo && vo.extendInfo.singleTaskStatus) return String(vo.extendInfo.singleTaskStatus);
      if (data && data.extendInfo && data.extendInfo.singleTaskStatus) return String(data.extendInfo.singleTaskStatus);
      return "";
    }

    function executeTask(task, info, source, attempt) {
      attempt = attempt || 0;
      var processId = String(task.processId);
      var outBizNo = source === "feeds" ? beijingCompactDate(Date.now()) : String(Date.now());
      log("等待 " + info.browseSeconds + "s: " + info.title);
      return sleep(info.browseSeconds * 1000 + 300).then(function () {
        return rpc(API.EXECUTE_TASK, {
          bizType: info.bizType,
          bizSubType: info.bizSubType,
          bizParam: info.bizParam,
          outBizNo: outBizNo
        });
      }).then(function (res) {
        if (!responseSuccess(res)) {
          var err = res && res.originError && res.originError.response ? res.originError.response : res;
          if ((err && err.retriable) && attempt < 1) {
            log("执行可重试，1秒后重试: " + info.title);
            return sleep(1000).then(function () { return executeTask(task, info, source, attempt + 1); });
          }
          log("执行失败 " + info.title + ": " + errorMessage(res));
          return { status: "failed" };
        }
        var data = getResultData(res);
        var vo = pickTaskProcess(data);
        var status = taskProcessStatus(vo, data);
        if (status === "COMPLETE" || status === "AWARDED") {
          log("任务完成 " + info.title);
          return { status: "done" };
        }
        log("已提交 " + info.title + "，查询结果...");
        return pollTaskDetail(task, info, 0, 0);
      }).catch(function (e) {
        log("执行异常 " + info.title + ": " + e.message);
        return { status: "failed" };
      });
    }

    function pollTaskDetail(task, info, attempt, consecutiveFailures) {
      if (attempt >= 6) {
        log("状态查询超时 " + info.title);
        return Promise.resolve({ status: "timeout" });
      }
      return sleep(2000).then(function () {
        var payload = { taskProcessId: String(task.processId) };
        if (task.__source === "index") payload.sourceInfo = "index";
        else if (task.__source === "signPage") payload.sourceInfo = "antmember";
        if (task.__alipayGrowthTask) {
          payload.alipayGrowthFlag = true;
          payload.configId = String(info.configId);
        }
        return rpc(API.TASK_DETAIL, payload);
      }).then(function (res) {
        if (!responseSuccess(res)) {
          consecutiveFailures++;
          if (consecutiveFailures >= 3) {
            log("连续查询失败 " + info.title + ": " + errorMessage(res));
            return { status: "failed" };
          }
          return pollTaskDetail(task, info, attempt + 1, consecutiveFailures);
        }
        var data = getResultData(res);
        var vo = pickTaskProcess(data);
        var status = taskProcessStatus(vo, data);
        if (status === "COMPLETE" || status === "AWARDED") {
          log("任务完成 " + info.title + (status === "AWARDED" ? " (已发奖)" : ""));
          return { status: "done" };
        }
        if (status === "EXPIRED" || status === "FAILED" || status === "UNCOMPLETED") {
          log("任务未完成 " + info.title + ": " + status);
          return { status: "failed" };
        }
        if (data.newTaskProcess) {
          log("任务进入下一阶段，保守停止: " + info.title);
          return { status: "done" };
        }
        return pollTaskDetail(task, info, attempt + 1, consecutiveFailures);
      }).catch(function (e) {
        log("状态查询异常 " + info.title + ": " + e.message);
        return pollTaskDetail(task, info, attempt + 1, consecutiveFailures + 1);
      });
    }

    function processTask(task) {
      if (runStart && Date.now() - runStart > MAX_RUNTIME_MS) {
        log("达到总时限，停止");
        return Promise.resolve({ status: "timeout" });
      }
      var check = isSafeBrowseTask(task);
      if (!check.ok) {
        var title = (task && task.simpleTaskConfig && (task.simpleTaskConfig.title || task.simpleTaskConfig.configId)) || "未知任务";
        log("跳过 " + title + ": " + check.reason);
        return Promise.resolve({ status: "skipped" });
      }
      var info = check.info;
      var status = task.status ? String(task.status) : "";
      if (status === "COMPLETE" || status === "AWARDED" || status === "EXPIRED" || status === "FAILED" || status === "UNCOMPLETED") {
        log("跳过 " + info.title + ": " + status);
        return Promise.resolve({ status: "skipped" });
      }
      var applyPromise;
      if (task.processId) {
        applyPromise = Promise.resolve(task);
      } else {
        applyPromise = applySingleTask(task, info, 0);
      }
      return applyPromise.then(function (applied) {
        if (!applied || !applied.processId) {
          log("跳过 " + info.title + ": 未获取到 processId");
          return { status: "failed" };
        }
        return executeTask(applied, info, task.__source || "signPage", 0);
      });
    }

    function processAllTasks(tasks) {
      var summary = { done: 0, failed: 0, skipped: 0, timeout: 0 };
      return prepareFeedsTasks(tasks).then(function () {
        return refreshFeedsTasks(tasks);
      }).then(function () {
        var executed = 0;
        var chain = Promise.resolve();
        for (var i = 0; i < tasks.length; i++) {
          (function (task) {
            chain = chain.then(function () {
              if (runStart && Date.now() - runStart > MAX_RUNTIME_MS) {
                summary.timeout++;
                return;
              }
              if (executed >= MAX_TASKS) {
                log("达到单次任务上限 " + MAX_TASKS + "，停止");
                return;
              }
              var check = isSafeBrowseTask(task);
              if (!check.ok) {
                var title = (task && task.simpleTaskConfig && (task.simpleTaskConfig.title || task.simpleTaskConfig.configId)) || "未知任务";
                log("跳过 " + title + ": " + check.reason);
                summary.skipped++;
                return;
              }
              var status = task.status ? String(task.status) : "";
              if (status === "COMPLETE" || status === "AWARDED" || status === "EXPIRED" || status === "FAILED" || status === "UNCOMPLETED") {
                log("跳过 " + check.info.title + ": " + status);
                summary.skipped++;
                return;
              }
              executed++;
              return processTask(task).then(function (result) {
                if (result.status === "done") summary.done++;
                else if (result.status === "failed") summary.failed++;
                else if (result.status === "timeout") summary.timeout++;
                else summary.skipped++;
              });
            });
          })(tasks[i]);
        }
        return chain;
      }).then(function () {
        var msg = "完成 " + summary.done + " 个，失败 " + summary.failed + " 个，跳过 " + summary.skipped + " 个";
        if (summary.timeout) msg += "，超时 " + summary.timeout + " 个";
        summary.message = msg;
        return summary;
      });
    }

    function homePointConfigStyle(config) {
      return config && config.taskStyle ? String(config.taskStyle) : "";
    }

    function homePointProcessStyle(process) {
      var style = process && process.taskConfig ? process.taskConfig.taskStyle : (process && process.taskStyle);
      return style ? String(style) : "";
    }

    function collectHomePointLists(data) {
      var configs = [];
      var processes = [];
      var seen = [];
      function walk(node, depth) {
        if (!node || typeof node !== "object" || depth > 8) return;
        if (seen.indexOf(node) !== -1) return;
        seen.push(node);
        if (!Array.isArray(node)) {
          if (Array.isArray(node.availableTaskConfigList)) {
            for (var i = 0; i < node.availableTaskConfigList.length; i++) configs.push(node.availableTaskConfigList[i]);
          }
          if (Array.isArray(node.availableTaskProcessList)) {
            for (var j = 0; j < node.availableTaskProcessList.length; j++) processes.push(node.availableTaskProcessList[j]);
          }
        }
        if (Array.isArray(node)) {
          for (var ai = 0; ai < node.length && ai < 100; ai++) walk(node[ai], depth + 1);
          return;
        }
        for (var k in node) {
          if (!Object.prototype.hasOwnProperty.call(node, k)) continue;
          var v = node[k];
          if (v && typeof v === "object") walk(v, depth + 1);
        }
      }
      walk(data, 0);
      return { configs: configs, processes: processes };
    }

    function summarizeTaskStyles(list, getter) {
      var styles = [];
      for (var i = 0; i < list.length && i < 12; i++) {
        var style = getter(list[i]);
        if (style && styles.indexOf(style) === -1) styles.push(style);
      }
      return styles.length ? styles.join("|") : "-";
    }

    function homePointDiagnostic(data, lists) {
      var keys = [];
      var unwrapped = getResultData(data);
      if (unwrapped && typeof unwrapped === "object" && !Array.isArray(unwrapped)) keys = Object.keys(unwrapped).slice(0, 12);
      return "keys=" + (keys.length ? keys.join(",") : "-") +
        ", configs=" + lists.configs.length +
        ", processes=" + lists.processes.length +
        ", configStyles=" + summarizeTaskStyles(lists.configs, homePointConfigStyle) +
        ", processStyles=" + summarizeTaskStyles(lists.processes, homePointProcessStyle);
    }

    function extractHomePointTask(data) {
      var config = null;
      var process = null;
      var lists = collectHomePointLists(data);
      var configs = lists.configs;
      var processes = lists.processes;
      for (var i = 0; i < configs.length; i++) {
        var c = configs[i];
        if (homePointConfigStyle(c) === HOME_POINT_STYLE) {
          config = c;
          break;
        }
      }
      for (var j = 0; j < processes.length; j++) {
        var p = processes[j];
        if (homePointProcessStyle(p) === HOME_POINT_STYLE) {
          process = p;
          break;
        }
      }
      if (!config && process && process.taskConfig) config = process.taskConfig;
      return {
        config: config,
        process: process,
        configCount: configs.length,
        processCount: processes.length,
        diagnostic: homePointDiagnostic(data, lists)
      };
    }

    function isHomePointDone(process) {
      if (!process || typeof process !== "object") return false;
      if (String(process.status || "") === "AWARDED") return true;
      var target = Number(process.targetCount);
      var current = Number(process.currentCount);
      return isFinite(target) && isFinite(current) && target > 0 && current >= target;
    }

    function applyHomePointTask(config, attempt) {
      attempt = attempt || 0;
      return rpc(API.HOME_APPLY_TASK, {
        taskConfigId: String(config.taskConfigId),
        relatedChannel: HOME_CHANNEL
      }).then(function (res) {
        if (!responseSuccess(res)) {
          var err = res && res.originError && res.originError.response ? res.originError.response : res;
          if (err && err.retriable && attempt < 1) {
            log("找积分任务领取可重试，1秒后重试");
            return sleep(1000).then(function () { return applyHomePointTask(config, attempt + 1); });
          }
          log("找积分任务领取失败: " + errorMessage(res));
          return null;
        }
        var data = getResultData(res);
        var next = data.availableTaskProcess || data.taskProcessVO || pickTaskProcess(data);
        if (!next) {
          log("找积分任务领取未返回任务进度");
          return null;
        }
        log("已领取找积分任务");
        return next;
      }).catch(function (e) {
        log("找积分任务领取异常: " + e.message);
        return null;
      });
    }

    function completeHomePointSlots(taskProcess, userId) {
      var process = taskProcess;
      if (!process || !process.taskProcessId) {
        log("找积分任务缺少 taskProcessId");
        return Promise.resolve({ status: "failed", message: "缺少 taskProcessId" });
      }
      if (isHomePointDone(process)) {
        log("今日找积分已完成");
        return Promise.resolve({ status: "already", message: "今日找积分已完成" });
      }
      var target = Number(process.targetCount);
      var current = Number(process.currentCount);
      if (!isFinite(target) || !isFinite(current) || target <= 0 || current < 0) {
        log("找积分任务进度字段缺失，跳过");
        return Promise.resolve({ status: "skipped", message: "缺少任务进度" });
      }
      var remaining = Math.min(Math.max(0, target - current), MAX_HOME_POINTS);
      if (remaining <= 0) {
        log("今日找积分已完成");
        return Promise.resolve({ status: "already", message: "今日找积分已完成" });
      }
      var uniqueTs = Date.now();
      var completed = 0;
      var failed = 0;
      function completeOne(pos, attempt) {
        attempt = attempt || 0;
        if (isHomePointDone(process)) return Promise.resolve();
        if (runStart && Date.now() - runStart > MAX_RUNTIME_MS) return Promise.resolve();
        var outBizNo = String(userId || "qx") + "_" + uniqueTs + "_" + pos;
        log("执行找积分 " + (pos + 1) + "/" + remaining + "...");
        return rpc(API.HOME_COMPLETE_TASK, {
          taskProcessId: String(process.taskProcessId),
          relatedChannel: HOME_CHANNEL,
          outBizNo: outBizNo
        }).then(function (res) {
          if (!responseSuccess(res)) {
            var err = res && res.originError && res.originError.response ? res.originError.response : res;
            if (err && err.retriable && attempt < 1) {
              log("找积分可重试，1秒后重试: " + (pos + 1) + "/" + remaining);
              return sleep(1000).then(function () { return completeOne(pos, attempt + 1); });
            }
            failed++;
            log("找积分失败 " + (pos + 1) + "/" + remaining + ": " + errorMessage(res));
            return;
          }
          var data = getResultData(res);
          var next = data.availableTaskProcess || data.taskProcessVO || pickTaskProcess(data);
          if (next && typeof next === "object") process = next;
          completed++;
          log("找积分已提交 " + (pos + 1) + "/" + remaining);
        }).catch(function (e) {
          failed++;
          log("找积分异常 " + (pos + 1) + "/" + remaining + ": " + e.message);
        });
      }
      var chain = Promise.resolve();
      for (var pos = 0; pos < remaining; pos++) {
        (function (pos) {
          chain = chain.then(function () {
            if (pos > 0) return sleep(1000).then(function () { return completeOne(pos, 0); });
            return completeOne(pos, 0);
          });
        })(pos);
      }
      return chain.then(function () {
        if (isHomePointDone(process)) {
          return { status: "done", message: "找积分完成，已领取 " + completed + " 次" };
        }
        if (completed > 0 && failed === 0) {
          return { status: "done", message: "找积分已执行 " + completed + " 次" };
        }
        return { status: "failed", message: "找积分完成 " + completed + " 次，失败 " + failed + " 次" };
      });
    }

    function runHomeFindPointTasks() {
      log("查询会员首页找积分任务...");
      return rpc(API.HOME_QUERY_TASK_LIST, { relatedChannel: HOME_CHANNEL }).then(function (res) {
        if (!responseSuccess(res)) {
          log("找积分任务查询失败: " + errorMessage(res));
          return { status: "failed", message: "找积分任务查询失败: " + errorMessage(res) };
        }
        var picked = extractHomePointTask(res);
        var config = picked.config;
        var process = picked.process;
        if (!config && !process) {
          log("未找到找积分任务: " + picked.diagnostic);
          return { status: "skipped", message: "找积分任务当前无任务" };
        }
        if (process && isHomePointDone(process)) {
          log("今日找积分已完成");
          return { status: "already", message: "今日找积分已完成" };
        }
        var applyPromise = Promise.resolve(process);
        if (!process) {
          if (!config || !config.taskConfigId) {
            log("找积分任务缺少 taskConfigId");
            return { status: "failed", message: "找积分任务缺少 taskConfigId" };
          }
          log("领取找积分任务...");
          applyPromise = applyHomePointTask(config, 0);
        }
        return applyPromise.then(function (taskProcess) {
          if (!taskProcess) return { status: "failed", message: "找积分任务领取失败" };
          return getHomeUserId().then(function (userId) {
            return completeHomePointSlots(taskProcess, userId);
          });
        });
      }).catch(function (e) {
        log("找积分流程异常: " + e.message);
        return { status: "failed", message: "找积分流程异常: " + e.message };
      });
    }

    function isMemberPointPhaseStyle(style) {
      return style === "MOTIVATED_TASK" || style === "WELFARE_TASK";
    }

    function collectMemberPointProcesses(data) {
      var lists = collectHomePointLists(data);
      var processes = [];
      var seenProcess = [];
      var seenKeys = {};

      function addProcess(p) {
        if (!p || typeof p !== "object") return;
        if (seenProcess.indexOf(p) !== -1) return;
        seenProcess.push(p);
        var style = homePointProcessStyle(p);
        var stages = Array.isArray(p.stageProcessList) ? p.stageProcessList : [];
        if (!isMemberPointPhaseStyle(style) && stages.length === 0) return;
        var pid = String(p.taskProcessId || p.processId || "");
        var cfgId = p.taskConfig && p.taskConfig.taskConfigId ? String(p.taskConfig.taskConfigId) : "";
        var key = pid ? "pid:" + pid : (style + ":" + cfgId + ":" + String(processes.length));
        if (seenKeys[key]) return;
        seenKeys[key] = true;
        processes.push(p);
      }

      for (var i = 0; i < lists.processes.length; i++) addProcess(lists.processes[i]);

      var seenNodes = [];
      function walk(node, depth) {
        if (!node || typeof node !== "object" || depth > 8) return;
        if (seenNodes.indexOf(node) !== -1) return;
        seenNodes.push(node);
        if (Array.isArray(node)) {
          for (var ai = 0; ai < node.length && ai < 100; ai++) walk(node[ai], depth + 1);
          return;
        }
        if (Array.isArray(node.taskProcessList)) {
          for (var ti = 0; ti < node.taskProcessList.length; ti++) addProcess(node.taskProcessList[ti]);
        }
        if (Array.isArray(node.taskProcessVOList)) {
          for (var vi = 0; vi < node.taskProcessVOList.length; vi++) addProcess(node.taskProcessVOList[vi]);
        }
        for (var k in node) {
          if (!Object.prototype.hasOwnProperty.call(node, k)) continue;
          var v = node[k];
          if (v && typeof v === "object") walk(v, depth + 1);
        }
      }
      walk(data, 0);

      return {
        processes: processes,
        configCount: lists.configs.length,
        processCount: lists.processes.length,
        configStyles: summarizeTaskStyles(lists.configs, homePointConfigStyle),
        processStyles: summarizeTaskStyles(lists.processes, homePointProcessStyle)
      };
    }

    function memberPointStageClaimable(stage) {
      if (!stage || typeof stage !== "object") return { ok: false, reason: "无阶段数据" };
      var status = String(stage.stageStatus || "");
      if (status === "AWARDED") return { ok: false, reason: "已领取" };
      if (status === "EXPIRED") return { ok: false, reason: "已过期" };
      if (status !== "COMPLETE") return { ok: false, reason: status || "未完成" };
      var material = stage.materialMap && typeof stage.materialMap === "object" ? stage.materialMap : {};
      var awardType = String(stage.awardType || material.awardType || "");
      var awardPoint = Number(stage.awardPoint || material.awardPoint || 0);
      if (awardType !== "POINT" && !(awardType === "" && awardPoint > 0)) {
        return { ok: false, reason: "奖励类型 " + (awardType || "未知") + " 非积分" };
      }
      var outBizNo = stage.awardRelatedOutBizNo || stage.awardOutBizNo || "";
      if (!outBizNo) return { ok: false, reason: "缺少奖励流水号" };
      return {
        ok: true,
        awardType: awardType || "POINT",
        outBizNo: String(outBizNo),
        awardPoint: isFinite(awardPoint) && awardPoint > 0 ? awardPoint : 0
      };
    }

    function awardMemberPointStage(process, stage, stageLabel) {
      var taskProcessId = String(process && (process.taskProcessId || process.processId) || "");
      var outBizNo = String(stage && (stage.awardRelatedOutBizNo || stage.awardOutBizNo) || "");
      if (!taskProcessId || !outBizNo) {
        log("阶段奖励跳过 " + stageLabel + ": 缺少任务或奖励流水号");
        return Promise.resolve({ status: "skipped" });
      }
      return rpc(API.MEMBER_POINT_AWARD, {
        taskProcessId: taskProcessId,
        awardRelatedOutBizNo: outBizNo
      }).then(function (res) {
        if (!responseSuccess(res)) {
          log("阶段奖励领取失败 " + stageLabel + ": " + errorMessage(res));
          return { status: "failed" };
        }
        var data = getResultData(res);
        var next = data && (data.availableTaskProcess || data.taskProcessVO);
        var points = Number(stage.awardPoint || (stage.materialMap && stage.materialMap.awardPoint) || 0);
        log("阶段奖励领取成功 " + stageLabel + (isFinite(points) && points > 0 ? " +" + points + "积分" : ""));
        return { status: "done", process: next || null };
      }).catch(function (e) {
        log("阶段奖励领取异常 " + stageLabel + ": " + e.message);
        return { status: "failed" };
      });
    }

    function runMemberPointPhaseTasks() {
      log("查询会员积分阶段任务...");
      return rpc(API.HOME_QUERY_TASK_LIST, { relatedChannel: MEMBER_POINT_CHANNEL }).then(function (res) {
        if (!responseSuccess(res)) {
          log("会员积分阶段任务查询失败: " + errorMessage(res));
          return {
            status: "failed",
            message: "会员积分阶段任务查询失败: " + errorMessage(res),
            awarded: 0,
            failed: 0,
            skipped: 0
          };
        }
        var picked = collectMemberPointProcesses(res);
        var processes = picked.processes;
        if (!processes.length) {
          var keys = [];
          var unwrapped = getResultData(res);
          if (unwrapped && typeof unwrapped === "object" && !Array.isArray(unwrapped)) {
            keys = Object.keys(unwrapped).slice(0, 12);
          }
          log("未找到会员积分阶段任务: keys=" + (keys.length ? keys.join(",") : "-") +
            ", configs=" + picked.configCount +
            ", processes=" + picked.processCount +
            ", configStyles=" + picked.configStyles +
            ", processStyles=" + picked.processStyles);
          return {
            status: "skipped",
            message: "会员积分阶段任务当前无任务",
            awarded: 0,
            failed: 0,
            skipped: 0
          };
        }
        var awarded = 0;
        var failed = 0;
        var skipped = 0;
        var chain = Promise.resolve();
        for (var i = 0; i < processes.length; i++) {
          (function (process) {
            chain = chain.then(function () {
              var style = homePointProcessStyle(process) || "UNKNOWN";
              var pid = String(process.taskProcessId || process.processId || "");
              var stages = Array.isArray(process.stageProcessList) ? process.stageProcessList : [];
              if (!pid || !stages.length) {
                log("会员积分阶段任务跳过: style=" + style +
                  ", stages=" + stages.length +
                  (pid ? "" : ", 缺少 taskProcessId"));
                skipped++;
                return;
              }
              var claimableCount = 0;
              for (var ci = 0; ci < stages.length; ci++) {
                if (memberPointStageClaimable(stages[ci]).ok) claimableCount++;
              }
              log("会员积分阶段任务: style=" + style +
                ", stages=" + stages.length +
                ", 可领取=" + claimableCount +
                ", status=" + (process.status || "-"));
              var stageChain = Promise.resolve();
              for (var j = 0; j < stages.length; j++) {
                (function (stage, index) {
                  stageChain = stageChain.then(function () {
                    var label = "阶段" + (index + 1) + "/" + stages.length;
                    var check = memberPointStageClaimable(stage);
                    if (!check.ok) {
                      if (check.reason.indexOf("奖励类型") === 0 || check.reason === "缺少奖励流水号") {
                        log("会员积分阶段跳过 " + label + ": " + check.reason);
                      }
                      skipped++;
                      return;
                    }
                    return awardMemberPointStage(process, stage, label).then(function (result) {
                      if (result.status === "done") awarded++;
                      else if (result.status === "failed") failed++;
                      else skipped++;
                    });
                  });
                })(stages[j], j);
              }
              return stageChain;
            });
          })(processes[i]);
        }
        return chain.then(function () {
          var parts = [];
          if (awarded > 0) parts.push("已领取 " + awarded + " 个");
          if (failed > 0) parts.push("失败 " + failed + " 个");
          var message = parts.length ? "会员积分阶段奖励" + parts.join("，") : "会员积分阶段任务暂无可领取奖励";
          log(message);
          return {
            status: failed ? "failed" : "done",
            message: message,
            awarded: awarded,
            failed: failed,
            skipped: skipped
          };
        });
      }).catch(function (e) {
        log("会员积分阶段任务异常: " + e.message);
        return {
          status: "failed",
          message: "会员积分阶段任务异常: " + e.message,
          awarded: 0,
          failed: 0,
          skipped: 0
        };
      });
    }

    function runHomePageTasks() {
      var findPointResult = null;
      var taskSummary = null;
      var memberPointResult = null;
      return runHomeFindPointTasks().then(function (result) {
        findPointResult = result;
      }).catch(function (e) {
        var msg = e && e.message ? e.message : String(e);
        findPointResult = { status: "failed", message: "找积分流程异常: " + msg };
      }).then(function () {
        return collectHomeTaskWallTasks();
      }).then(function (tasks) {
        log("首页任务墙共收集 " + tasks.length + " 个任务");
        return processAllTasks(tasks);
      }).then(function (summary) {
        taskSummary = summary;
      }).catch(function (e) {
        var msg = e && e.message ? e.message : String(e);
        log("首页任务墙流程异常: " + msg);
        taskSummary = { done: 0, failed: 0, skipped: 0, timeout: 0, message: "首页任务墙异常: " + msg };
      }).then(function () {
        return runMemberPointPhaseTasks();
      }).then(function (result) {
        memberPointResult = result;
      }).catch(function (e) {
        var msg = e && e.message ? e.message : String(e);
        memberPointResult = {
          status: "failed",
          message: "会员积分阶段任务异常: " + msg,
          awarded: 0,
          failed: 0,
          skipped: 0
        };
      }).then(function () {
        var findMessage = findPointResult && findPointResult.message ? findPointResult.message : "找积分完成";
        var taskMessage = taskSummary && taskSummary.message ? taskSummary.message : "首页任务墙完成";
        var memberMessage = memberPointResult && memberPointResult.message ? memberPointResult.message : "会员积分阶段任务完成";
        var failed = (findPointResult && findPointResult.status === "failed") ||
          (taskSummary && taskSummary.failed > 0) ||
          (memberPointResult && memberPointResult.status === "failed");
        return {
          status: failed ? "failed" : "done",
          message: findMessage + "；首页任务墙：" + taskMessage + "；会员积分：" + memberMessage,
          findPoint: findPointResult,
          tasks: taskSummary,
          memberPoint: memberPointResult
        };
      });
    }

    function loadState() {
      try {
        var raw = window.localStorage && window.localStorage.getItem(STATE_KEY);
        if (!raw) return {};
        var obj = JSON.parse(raw);
        return obj && typeof obj === "object" ? obj : {};
      } catch (e) {
        return {};
      }
    }

    function saveState(state) {
      try {
        if (window.localStorage) window.localStorage.setItem(STATE_KEY, JSON.stringify(state));
      } catch (e) {}
    }

    function waitForBridge(timeoutMs) {
      return new Promise(function (resolve, reject) {
        var start = Date.now();
        function check() {
          var bridge = window.AlipayJSBridge || window.__MOCK_ALIPAY_JSBRIDGE__;
          if (bridge && typeof bridge.call === "function") {
            resolve(bridge);
            return;
          }
          if (Date.now() - start > timeoutMs) {
            reject(new Error("等待 AlipayJSBridge 超时"));
            return;
          }
          setTimeout(check, 200);
        }
        if (typeof document !== "undefined" && document && document.addEventListener) {
          document.addEventListener("AlipayJSBridgeReady", check, false);
        }
        check();
      });
    }

    function ensureUI() {
      if (ui.root) return;
      if (typeof document === "undefined" || !document || !document.body || typeof document.createElement !== "function") return;
      var root = document.createElement("div");
      root.id = "alipay-points-qx-panel";
      root.style.cssText = "position:fixed;right:10px;bottom:10px;z-index:2147483647;width:360px;max-width:92vw;background:rgba(20,20,20,0.88);color:#fff;font:12px/1.45 -apple-system,BlinkMacSystemFont,'PingFang SC',sans-serif;border-radius:10px;box-shadow:0 4px 16px rgba(0,0,0,0.35);overflow:hidden;";
      var header = document.createElement("div");
      header.style.cssText = "display:flex;align-items:center;gap:6px;padding:8px 10px;background:rgba(255,255,255,0.08);";
      var title = document.createElement("div");
      title.textContent = "支付宝积分 QX";
      title.style.cssText = "flex:1;font-weight:600;font-size:12px;";
      var status = document.createElement("span");
      status.textContent = "就绪";
      status.style.cssText = "font-size:11px;color:#9fe3a5;max-width:120px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;";
      var btn = document.createElement("button");
      btn.type = "button";
      btn.textContent = "重跑";
      btn.style.cssText = "border:0;border-radius:6px;padding:3px 8px;background:#1677ff;color:#fff;font-size:11px;";
      btn.onclick = function () { runOnce(true); };
      var toggle = document.createElement("button");
      toggle.type = "button";
      toggle.textContent = "收起";
      toggle.style.cssText = "border:0;border-radius:6px;padding:3px 8px;background:rgba(255,255,255,0.18);color:#fff;font-size:11px;";
      header.appendChild(title);
      header.appendChild(status);
      header.appendChild(btn);
      header.appendChild(toggle);
      var logEl = document.createElement("div");
      logEl.style.cssText = "max-height:160px;overflow:auto;padding:6px 10px 8px;white-space:pre-wrap;word-break:break-word;font-family:ui-monospace,Menlo,monospace;font-size:11px;color:#e8e8e8;";
      toggle.onclick = function () {
        ui.collapsed = !ui.collapsed;
        logEl.style.display = ui.collapsed ? "none" : "block";
        toggle.textContent = ui.collapsed ? "展开" : "收起";
      };
      root.appendChild(header);
      root.appendChild(logEl);
      document.body.appendChild(root);
      ui.root = root;
      ui.logEl = logEl;
      ui.statusEl = status;
      ui.buttonEl = btn;
      for (var i = 0; i < logs.length; i++) {
        var line = document.createElement("div");
        line.textContent = logs[i];
        logEl.appendChild(line);
      }
      logEl.scrollTop = logEl.scrollHeight;
    }

    function log(msg) {
      var line = "[" + beijingTime() + "] " + msg;
      logs.push(line);
      if (logs.length > LOG_LIMIT) logs.shift();
      try { if (typeof console !== "undefined" && console.log) console.log("[alipay-points-qx]", msg); } catch (e) {}
      ensureUI();
      if (ui.logEl) {
        var div = document.createElement("div");
        div.textContent = line;
        ui.logEl.appendChild(div);
        while (ui.logEl.childNodes && ui.logEl.childNodes.length > LOG_LIMIT) {
          ui.logEl.removeChild(ui.logEl.firstChild);
        }
        ui.logEl.scrollTop = ui.logEl.scrollHeight;
      }
    }

    function updateUIStatus(text) {
      ensureUI();
      if (ui.statusEl) ui.statusEl.textContent = text;
    }

    function runOnce(manual) {
      if (running) {
        log("已有任务在运行");
        return Promise.resolve();
      }
      running = true;
      runStart = Date.now();
      var today = beijingDate(Date.now());
      var kind = pageKind();
      var state = loadState();
      if (state.date !== today) {
        state = newState(today);
      }
      state.manual = !!manual;
      updateUIStatus("等待 AlipayJSBridge...");
      log("脚本版本 " + SCRIPT_VERSION);
      log((manual ? "手动重跑" : "自动执行") + "开始 " + today + (kind === "home" ? "（会员首页）" : "（签到页）"));
      if (kind === "home") {
        return waitForBridge(15000).then(function () {
          state.homeAutoRan = true;
          state.homeLastRunAt = Date.now();
          saveState(state);
          updateUIStatus("运行中...");
          return runHomePageTasks();
        }).then(function (result) {
          state.homeFindPoint = result.findPoint;
          state.homeTasks = result.tasks;
          state.memberPoint = result.memberPoint;
          state.homeLastSummary = result;
          saveState(state);
          log(result && result.message ? result.message : "首页任务完成");
          updateUIStatus(result && result.status === "failed" ? "部分完成" : "已完成");
        }).catch(function (e) {
          log("运行异常: " + (e && e.message ? e.message : e));
          updateUIStatus("异常");
        }).then(function () {
          running = false;
        });
      }
      return waitForBridge(15000).then(function () {
        state.autoRan = true;
        state.lastRunAt = Date.now();
        saveState(state);
        updateUIStatus("运行中...");
        return doSignIn();
      }).then(function (signResult) {
        state.signIn = signResult;
        saveState(state);
        return collectAllTasks();
      }).then(function (tasks) {
        log("共收集任务 " + tasks.length + " 个");
        return processAllTasks(tasks);
      }).then(function (summary) {
        state.lastSummary = summary;
        saveState(state);
        log(summary.message);
        updateUIStatus(summary.failed ? "部分完成" : "已完成");
      }).catch(function (e) {
        log("运行异常: " + (e && e.message ? e.message : e));
        updateUIStatus("异常");
      }).then(function () {
        running = false;
      });
    }

    function boot() {
      if (window[BOOT_FLAG]) return;
      window[BOOT_FLAG] = true;
      function start() {
        ensureUI();
        var today = beijingDate(Date.now());
        var state = loadState();
        if (state.date !== today) {
          state = newState(today);
          saveState(state);
        }
        if (pageKind() === "home") {
          if (state.homeAutoRan === true) {
            log("今日会员首页已自动执行，点击“重跑”可再次执行");
            updateUIStatus("今日已执行");
            return;
          }
        } else if (state.autoRan === true) {
          log("今日已自动执行，点击“重跑”可再次执行");
          updateUIStatus("今日已执行");
          return;
        }
        runOnce(false);
      }
      if (typeof document !== "undefined" && document && document.readyState === "loading" && document.addEventListener) {
        document.addEventListener("DOMContentLoaded", start, false);
      } else {
        start();
      }
    }

    window.__ALIPAY_POINTS_QX__ = {
      API: API,
      runOnce: runOnce,
      boot: boot,
      mergeSourcePassMap: mergeSourcePassMap,
      normalizeResponse: normalizeResponse,
      responseSuccess: responseSuccess,
      errorMessage: errorMessage,
      getResultData: getResultData,
      isSignedToday: isSignedToday,
      parseTargetBusiness: parseTargetBusiness,
      isSafeBrowseTask: isSafeBrowseTask,
      extractTasksFromSignPage: extractTasksFromSignPage,
      extractNewUserTasks: extractNewUserTasks,
      applySingleTask: applySingleTask,
      processAllTasks: processAllTasks,
      processTask: processTask,
      pickTaskProcess: pickTaskProcess,
      extractHomePointTask: extractHomePointTask,
      runHomeFindPointTasks: runHomeFindPointTasks,
      collectMemberPointProcesses: collectMemberPointProcesses,
      memberPointStageClaimable: memberPointStageClaimable,
      runMemberPointPhaseTasks: runMemberPointPhaseTasks,
      collectHomeTaskWallTasks: collectHomeTaskWallTasks,
      runHomePageTasks: runHomePageTasks,
      pageKind: pageKind,
      beijingDate: beijingDate,
      beijingCompactDate: beijingCompactDate,
      uuid: uuid,
      sleep: sleep,
      loadState: loadState,
      saveState: saveState,
      getLogs: function () { return logs.slice(); },
      isRunning: function () { return running; }
    };

    if (!window.__ALIPAY_POINTS_QX_TEST__) {
      boot();
    }
  }

  var isQX = typeof $response !== "undefined" && $response && typeof $response.body === "string";
  if (!isQX) {
    if (typeof $done === "function") $done({});
    return;
  }

  var html = $response.body;
  if (html.indexOf("alipay-points-qx-injected") !== -1) {
    $done({ body: html });
    return;
  }

  var source = "(" + runtime.toString() + ")();";
  source = source.replace(/<\/script/gi, "<\\/script");
  var tag = '<script id="alipay-points-qx-injected">' + source + "</script>";
  var lower = html.toLowerCase();
  var idx = lower.lastIndexOf("</body>");
  var out = idx !== -1 ? html.slice(0, idx) + tag + html.slice(idx) : html + tag;
  $done({ body: out });
})();
