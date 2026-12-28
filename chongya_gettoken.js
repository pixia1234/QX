/* Quantumult X 纯手机本地冲鸭脚本
 *
 * 作用：
 * 1. 拦截任务列表响应，在列表顶部注入“冲鸭一键任务”入口。
 * 2. 入口打开 pages/webview-t/index，加载本脚本 echo 出来的本地 driver 页面。
 * 3. driver 每次通过 H5 桥主动调用 my.getAuthCode 获取新鲜 authCode，一次只报名一个任务，
 *    不把 authCode 上传到任何服务器，也不复用 authCode。
 * 4. 在手机本地完成签到、任务报名、等待浏览时间、状态轮询，并自动刷新 token。
 *
 * 不依赖 WebDAV、本机服务器、cron、Bark 或 $notify。
 */

var API = "https://gdbizweb.alipay-eco.com";
var DRIVER_URL = "https://gdbizweb.alipay-eco.com/qx/chongya-driver.html";
var NEXT_URL = "https://gdbizweb.alipay-eco.com/qx/chongya/next";
var APP_ID = "2021004113642010";
var USER_ID = "2088422646802622";
var TOKEN = "eyJhbGciOiJIUzI1NiJ9.eyJ0eXBlIjoiYWNjZXNzIiwidXNlckluZm8iOiJ7XCJhdmF0YXJVcmxcIjpcIi0xXCIsXCJiaW5kUGhvbmVcIjpcIi0xXCIsXCJjZXJ0aWZpZWRcIjpcIi0xXCIsXCJjaXR5XCI6XCItMVwiLFwiZXh0MFwiOlwiLTFcIixcImdkU3RhdHVzXCI6MCxcImdkVXNlcklkXCI6XCJVRDIzMTIyMjE0MzMxOTI4NTAyMDAyNjAwMDAwMzMyXCIsXCJnZW5kZXJcIjpcIi0xXCIsXCJnbXRDcmVhdGVcIjoxNzAzMjI2Nzk5MDAwLFwiaXNwVHlwZVwiOi0xLFwibXBvaW50QWNjZXNzVG9rZW5cIjpcIi0xXCIsXCJuaWNrTmFtZVwiOlwiLTFcIixcInByb3ZpbmNlXCI6XCItMVwiLFwic2VjdXJpdHlQaG9uZVwiOlwiLTFcIixcInNvdXJjZUNvZGVcIjpcImppbmd4dWFuZnV3dVwiLFwic3R1ZGVudENlcnRpZmllZFwiOlwiRlwiLFwidXNlcklkXCI6XCIyMDg4NDIyNjQ2ODAyNjIyXCIsXCJ1c2VyU3RhdHVzXCI6XCItMVwiLFwidXNlclR5cGVcIjoyfSIsImlhdCI6MTc5ODM3MzA1MSwiZXhwIjoxNzk4NDYzMDUxfQ.YmoyGtDzAyHywCbpQTZLobQ13MxwmqOSfWj6goQ9X8U";
var REFRESH_TOKEN = "eyJhbGciOiJIUzI1NiJ9.eyJ0eXBlIjoicmVmcmVzaCIsInVzZXJJbmZvIjoie1wiYXZhdGFyVXJsXCI6XCItMVwiLFwiYmluZFBob25lXCI6XCItMVwiLFwiY2VydGlmaWVkXCI6XCItMVwiLFwiY2l0eVwiOlwiLTFcIixcImV4dDBcIjpcIi0xXCIsXCJnZFN0YXR1c1wiOjAsXCJnZFVzZXJJZFwiOlwiVUQyMzEyMjIxNDMzMTkyODUwMjAwMjYwMDAwMDMzMlwiLFwiZ2VuZGVyXCI6XCItMVwiLFwiZ210Q3JlYXRlXCI6MTcwMzIyNjc5OTAwMCxcImlzcFR5cGVcIjotMSxcIm1wb2ludEFjY2Vzc1Rva2VuXCI6XCItMVwiLFwibmlja05hbWVcIjpcIi0xXCIsXCJwcm92aW5jZVwiOlwiLTFcIixcInNlY3VyaXR5UGhvbmVcIjpcIi0xXCIsXCJzb3VyY2VDb2RlXCI6XCJqaW5neHVhbmZ1d3VcIixcInN0dWRlbnRDZXJ0aWZpZWRcIjpcIkZcIixcInVzZXJJZFwiOlwiMjA4ODQyMjY0NjgwMjYyMlwiLFwidXNlclN0YXR1c1wiOlwiLTFcIixcInVzZXJUeXBlXCI6Mn0iLCJpYXQiOjE3OTgzNzMwNTEsImV4cCI6MTc5ODQ2NjY1MX0.ZpXQfCpgmi2WVdrL8OP_TaeGthKfCPNk4gpsxv6Acoc";
var SIGN_KEY = "9aqd6W13TxKrTupVpL5K8DqlIE";
var TOKEN_EXPIRE_TIME = 1798463051000;
var REFRESH_TOKEN_EXPIRE_TIME = 1798466651000;
var TASK_CEN_ID = "AP17266821";
var SCENE_ID = "GDS_99";
var CHANNEL_SOURCE = "self";
var VERSION = "6";
var APP_SOURCE = "chongya";
var DRIVER_TASK_ID = "APQXDRIVER001";
var DRIVER_BROWSE_SECONDS = 86400;
var UA = "Mozilla/5.0 (iPhone; CPU iPhone OS 16_4_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/20E252 ChannelId(16) Ariver/1.1.0 AliApp(AP/12.12.1.6000) Nebula WK RVKType(0) AlipayDefined(nt:WIFI,ws:390|844|3.0) AlipayClient/12.12.1.6000 Language/zh-Hans Region/CN NebulaX/1.0.0 XRiver/10.2.58.1 DTN/2.0";
var REFERER = "https://2021004113642010.hybrid.alipay-eco.com/2021004113642010/0.2.2612231717.12/index.html#pages/index/index";
var EXCLUDE = ["CPA", "银行", "开卡", "股票", "开户", "下载&登录", "蚂蚁阿福", "充值-", "折扣充", "天天充鸭", "号卡", "流量卡", "手机充值", "手机数码回收", "蚁问问卷", "玩梦幻消除战", "玩我的花园世界", "玩王者之弈", "去玩小游戏", "玩游戏赚现金", "添加顺风车", "借呗", "快手", "缴费任务", "外投", "高阳", "万唯", "消息订阅", "通讯频道消息订阅", "收藏冲鸭小程序", "蚂蚁财富登录访问", "SHOUCANG99", "DINGYUE99"];
var AUTH_CODE_ERRORS = ["90911", "90910", "90907", "20000", "11000"];
var PREF_CREDS = "chongya_qx_pure_creds_v1";
var PREF_STATE = "chongya_qx_pure_state_v1";
var SERVER_OFFSET = 0;

function pad2(value) {
  return (value < 10 ? "0" : "") + value;
}

function todayCST(offset) {
  var d = new Date(Date.now() + (offset || 0) + 8 * 3600 * 1000);
  return d.getUTCFullYear() + "-" + pad2(d.getUTCMonth() + 1) + "-" + pad2(d.getUTCDate());
}

function parseJson(text) {
  if (!text || typeof text !== "string") return null;
  try { return JSON.parse(text); } catch (e) { return null; }
}

function getHeader(headers, name) {
  if (!headers) return "";
  var lower = String(name).toLowerCase();
  for (var key in headers) {
    if (Object.prototype.hasOwnProperty.call(headers, key) && String(key).toLowerCase() === lower) {
      var value = headers[key];
      return value === undefined || value === null ? "" : String(value);
    }
  }
  return "";
}

function getQueryParam(url, name) {
  var text = String(url || "");
  var index = text.indexOf("?");
  if (index < 0) return "";
  var query = text.slice(index + 1).split("#")[0];
  var parts = query.split("&");
  for (var i = 0; i < parts.length; i++) {
    var pair = parts[i].split("=");
    if (decodeURIComponent(pair[0] || "") === name) {
      return decodeURIComponent(pair.slice(1).join("=") || "");
    }
  }
  return "";
}

function md5(ascii) {
  function rol(value, amount) { return (value << amount) | (value >>> (32 - amount)); }
  function hexByte(value) { return ("0" + (value & 0xff).toString(16)).slice(-2); }
  function hexWord(value) { return hexByte(value) + hexByte(value >>> 8) + hexByte(value >>> 16) + hexByte(value >>> 24); }
  var bytes = [];
  for (var i = 0; i < ascii.length; i++) bytes.push(ascii.charCodeAt(i));
  bytes.push(0x80);
  while (bytes.length % 64 !== 56) bytes.push(0);
  var bitLength = ascii.length * 8;
  var bitLengthHigh = Math.floor(bitLength / 4294967296);
  bytes.push(
    bitLength & 0xff,
    (bitLength >>> 8) & 0xff,
    (bitLength >>> 16) & 0xff,
    (bitLength >>> 24) & 0xff,
    bitLengthHigh & 0xff,
    (bitLengthHigh >>> 8) & 0xff,
    (bitLengthHigh >>> 16) & 0xff,
    (bitLengthHigh >>> 24) & 0xff
  );
  var words = [];
  for (var pos = 0; pos < bytes.length; pos += 4) {
    words[pos >> 2] = bytes[pos] + (bytes[pos + 1] << 8) + (bytes[pos + 2] << 16) + (bytes[pos + 3] << 24);
  }
  var state = [0x67452301, 0xefcdab89, 0x98badcfe, 0x10325476];
  var constants = [];
  for (var idx = 0; idx < 64; idx++) constants[idx] = Math.floor(Math.abs(Math.sin(idx + 1)) * 4294967296) | 0;
  var shifts = [7, 12, 17, 22, 7, 12, 17, 22, 7, 12, 17, 22, 7, 12, 17, 22, 5, 9, 14, 20, 5, 9, 14, 20, 5, 9, 14, 20, 5, 9, 14, 20, 4, 11, 16, 23, 4, 11, 16, 23, 4, 11, 16, 23, 4, 11, 16, 23, 6, 10, 15, 21, 6, 10, 15, 21, 6, 10, 15, 21, 6, 10, 15, 21];
  for (var block = 0; block < words.length; block += 16) {
    var a = state[0], b = state[1], c = state[2], d = state[3];
    for (var step = 0; step < 64; step++) {
      var func, wordIndex;
      if (step < 16) {
        func = (b & c) | ((~b) & d);
        wordIndex = step;
      } else if (step < 32) {
        func = (d & b) | ((~d) & c);
        wordIndex = (5 * step + 1) % 16;
      } else if (step < 48) {
        func = b ^ c ^ d;
        wordIndex = (3 * step + 5) % 16;
      } else {
        func = c ^ (b | (~d));
        wordIndex = (7 * step) % 16;
      }
      var toRotate = (a + func + constants[step] + words[block + wordIndex]) | 0;
      var nextB = (b + rol(toRotate, shifts[step])) | 0;
      a = d; d = c; c = b; b = nextB;
    }
    state[0] = (state[0] + a) | 0;
    state[1] = (state[1] + b) | 0;
    state[2] = (state[2] + c) | 0;
    state[3] = (state[3] + d) | 0;
  }
  return hexWord(state[0]) + hexWord(state[1]) + hexWord(state[2]) + hexWord(state[3]);
}

var _md5Check = md5("timestamp=1798369222870&nonce=PlO5TWsPCWIOJpLX&9aqd6W13TxKrTupVpL5K8DqlIE");
if (_md5Check !== "81ab5678d4ab2bd19a4b83ab34cc4354") {
  console.log("[冲鸭QX] md5 self-check failed: " + _md5Check);
}

function randomNonce() {
  var chars = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789";
  var out = "";
  for (var i = 0; i < 16; i++) out += chars.charAt(Math.floor(Math.random() * chars.length));
  return out;
}

function generateSign(ts, nonce, signKey) {
  return md5("timestamp=" + ts + "&nonce=" + nonce + "&" + signKey);
}

function decodeBase64(input) {
  var alphabet = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";
  var text = String(input || "").replace(/[^A-Za-z0-9+/=]/g, "");
  var out = "";
  for (var i = 0; i < text.length; i += 4) {
    var c1 = alphabet.indexOf(text.charAt(i));
    var c2 = alphabet.indexOf(text.charAt(i + 1));
    var c3 = text.charAt(i + 2) === "=" ? -1 : alphabet.indexOf(text.charAt(i + 2));
    var c4 = text.charAt(i + 3) === "=" ? -1 : alphabet.indexOf(text.charAt(i + 3));
    if (c1 < 0 || c2 < 0) break;
    var value = (c1 << 18) | (c2 << 12) | ((c3 < 0 ? 0 : c3) << 6) | (c4 < 0 ? 0 : c4);
    out += String.fromCharCode((value >> 16) & 0xff);
    if (c3 >= 0) out += String.fromCharCode((value >> 8) & 0xff);
    if (c4 >= 0) out += String.fromCharCode(value & 0xff);
  }
  return out;
}

function jwtExpiresMs(token) {
  try {
    var parts = String(token || "").split(".");
    if (parts.length < 2) return 0;
    var b64 = parts[1].replace(/-/g, "+").replace(/_/g, "/");
    while (b64.length % 4) b64 += "=";
    var text = decodeBase64(b64);
    if (!text) return 0;
    var payload = JSON.parse(text);
    return payload && payload.exp ? Number(payload.exp) * 1000 : 0;
  } catch (e) {
    return 0;
  }
}

function loadCreds() {
  var creds = {
    userId: USER_ID,
    token: TOKEN,
    refreshToken: REFRESH_TOKEN,
    signKey: SIGN_KEY,
    tokenExpireTime: TOKEN_EXPIRE_TIME,
    refreshTokenExpireTime: REFRESH_TOKEN_EXPIRE_TIME,
    refreshExpired: false
  };
  try {
    var saved = parseJson($prefs.valueForKey(PREF_CREDS));
    if (saved) {
      if (saved.userId) creds.userId = String(saved.userId);
      if (saved.token) creds.token = String(saved.token);
      if (saved.refreshToken) creds.refreshToken = String(saved.refreshToken);
      if (saved.signKey) creds.signKey = String(saved.signKey);
      if (saved.tokenExpireTime) creds.tokenExpireTime = Number(saved.tokenExpireTime);
      if (saved.refreshTokenExpireTime) creds.refreshTokenExpireTime = Number(saved.refreshTokenExpireTime);
      if (saved.refreshExpired === true) creds.refreshExpired = true;
    }
  } catch (e) {}
  if (!creds.tokenExpireTime) creds.tokenExpireTime = jwtExpiresMs(creds.token);
  if (!creds.refreshTokenExpireTime) creds.refreshTokenExpireTime = jwtExpiresMs(creds.refreshToken);
  return creds;
}

function saveCreds(creds) {
  try { $prefs.setValueForKey(JSON.stringify(creds), PREF_CREDS); } catch (e) {}
}

function applyTokenData(creds, data) {
  if (!data) return;
  if (data.token) {
    creds.token = String(data.token);
    creds.tokenExpireTime = data.tokenExpireTime ? Number(data.tokenExpireTime) : jwtExpiresMs(data.token);
  }
  if (data.refreshToken) {
    creds.refreshToken = String(data.refreshToken);
    creds.refreshTokenExpireTime = data.refreshTokenExpireTime ? Number(data.refreshTokenExpireTime) : jwtExpiresMs(data.refreshToken);
  }
  if (data.key) creds.signKey = String(data.key);
  if (data.userId) creds.userId = String(data.userId);
  creds.refreshExpired = false;
}

function parseHeaderTime(value) {
  if (!value) return 0;
  var number = Number(value);
  if (isFinite(number) && number > 1000000000) return number > 1000000000000 ? number : number * 1000;
  var parsed = Date.parse(String(value));
  return isFinite(parsed) ? parsed : 0;
}

function captureServerTime(reqHeaders, respHeaders) {
  var now = Date.now();
  var reqTs = Number(getHeader(reqHeaders, "timestamp"));
  var candidate = 0;
  var fromRequest = false;
  if (reqTs > 1000000000000 && Math.abs(reqTs - now) < 24 * 3600 * 1000) {
    candidate = reqTs;
    fromRequest = true;
  }
  if (!candidate) candidate = parseHeaderTime(getHeader(respHeaders, "server-time"));
  if (!candidate) candidate = parseHeaderTime(getHeader(respHeaders, "date"));
  if (candidate) {
    var offset = candidate - now;
    if (Math.abs(offset) < 24 * 3600 * 1000) {
      if (fromRequest || !SERVER_OFFSET || Math.abs(offset - SERVER_OFFSET) > 1500) SERVER_OFFSET = offset;
    }
  }
  return SERVER_OFFSET;
}

function serverNow() {
  return Date.now() + SERVER_OFFSET;
}

function defaultState(offset) {
  return {
    date: todayCST(offset || 0),
    serverOffset: offset || 0,
    signin: { status: "pending", message: "" },
    tasks: {},
    order: [],
    activeTaskId: "",
    updatedAt: 0
  };
}

function loadState() {
  var state = null;
  try { state = parseJson($prefs.valueForKey(PREF_STATE)); } catch (e) {}
  var savedOffset = state && typeof state.serverOffset === "number" ? state.serverOffset : 0;
  SERVER_OFFSET = savedOffset;
  var today = todayCST(savedOffset);
  if (!state || state.date !== today) state = defaultState(savedOffset);
  if (!state.tasks) state.tasks = {};
  if (!state.order) state.order = [];
  if (!state.signin) state.signin = { status: "pending", message: "" };
  if (state.activeTaskId === undefined) state.activeTaskId = "";
  return state;
}

function saveState(state) {
  state.serverOffset = SERVER_OFFSET;
  state.updatedAt = Date.now();
  try { $prefs.setValueForKey(JSON.stringify(state), PREF_STATE); } catch (e) {}
}

function isOk(body) {
  return !!body && String(body.code) === "10000";
}

function errorText(body) {
  if (!body) return "empty response";
  var parts = [];
  if (body.sub_code !== undefined && body.sub_code !== null && String(body.sub_code) !== "") parts.push("sub_code=" + body.sub_code);
  if (body.sub_msg) parts.push(String(body.sub_msg));
  else if (body.msg) parts.push(String(body.msg));
  else if (body.message) parts.push(String(body.message));
  else if (body.code !== undefined) parts.push("code=" + body.code);
  return parts.join(" ") || "unknown error";
}

function isAuthCodeError(body) {
  if (!body) return false;
  if (AUTH_CODE_ERRORS.indexOf(String(body.sub_code)) >= 0) return true;
  var message = String(body.sub_msg || "") + " " + String(body.msg || "") + " " + String(body.message || "");
  return /authCode|auth_code|授权码|授权已过期|已失效|已使用/i.test(message);
}

function isSafeTask(task) {
  if (!task || !task.taskId || task.taskId === DRIVER_TASK_ID) return false;
  if (task.source === "cpa" || task.fuyaoTaskInfo) return false;
  if (["SHOUCANG99", "DINGYUE99", "CHARGE"].indexOf(task.bizTaskType) >= 0) return false;
  if (task.needSignUp === false) return false;
  if (["BROWSER", "TRANSFORMER"].indexOf(task.taskType) < 0) return false;
  var name = String(task.taskName || "");
  for (var i = 0; i < EXCLUDE.length; i++) {
    if (name.indexOf(EXCLUDE[i]) >= 0) return false;
  }
  return true;
}

function signupPayload(task) {
  var payload = {
    needSignUp: true,
    taskId: task.taskId,
    taskName: task.taskName,
    type: task.taskType,
    taskCenId: TASK_CEN_ID,
    sceneId: SCENE_ID
  };
  if (task.bizTaskType === "WALK") payload.channelSource = CHANNEL_SOURCE;
  else payload.acType = "";
  return payload;
}

function fetchJson(method, url, headers, body) {
  var options = {
    url: url,
    method: method || "GET",
    headers: headers || {},
    opts: { "auto-cookie": false }
  };
  if (body !== undefined && body !== null) options.body = typeof body === "string" ? body : JSON.stringify(body);
  return $task.fetch(options).then(function (resp) {
    var text = resp && resp.body !== undefined && resp.body !== null ? resp.body : "";
    return {
      statusCode: resp ? resp.statusCode : 0,
      headers: resp ? resp.headers : {},
      text: text,
      data: parseJson(text)
    };
  }, function (reason) {
    return {
      statusCode: 0,
      headers: {},
      text: "",
      data: null,
      error: reason && reason.error ? reason.error : String(reason)
    };
  });
}

function apiHeaders(creds, authCode, ts, nonce) {
  var headers = {
    "Content-Type": "application/json",
    "userId": creds.userId,
    "Authorization": creds.token,
    "timestamp": String(ts),
    "nonce": nonce,
    "sign": generateSign(String(ts), nonce, creds.signKey),
    "appSource": APP_SOURCE,
    "Referer": REFERER,
    "User-Agent": UA,
    "Accept": "*/*",
    "x-allow-afts-limit": "true"
  };
  if (authCode) headers["authCode"] = authCode;
  return headers;
}

function apiCall(creds, path, payload, authCode) {
  var ts = serverNow();
  var nonce = randomNonce();
  var query = "?channelSource=" + CHANNEL_SOURCE + "&version=" + VERSION;
  if (authCode) query += "&authCode=" + encodeURIComponent(authCode);
  var url = API + path + query;
  return fetchJson("POST", url, apiHeaders(creds, authCode, ts, nonce), payload || {}).then(function (res) {
    if (res.headers) captureServerTime(null, res.headers);
    return res;
  });
}

function refreshCreds(creds) {
  if (!creds.refreshToken || creds.refreshExpired) return Promise.resolve(false);
  var url = API + "/goduck/getToken?authCode=-1&version=" + VERSION + "&channelSource=" + CHANNEL_SOURCE;
  var headers = {
    "Content-Type": "application/json",
    "userId": "",
    "refresh-authorization": creds.refreshToken,
    "Referer": REFERER,
    "User-Agent": UA,
    "Accept": "*/*"
  };
  return fetchJson("GET", url, headers, null).then(function (res) {
    if (res.headers) captureServerTime(null, res.headers);
    var body = res.data || {};
    if (isOk(body) && body.data && body.data.token) {
      applyTokenData(creds, body.data);
      saveCreds(creds);
      console.log("[冲鸭QX] token 已刷新，expireTime=" + creds.tokenExpireTime);
      return true;
    }
    if (String(body.sub_code) === "40003" || String(body.code) === "40003") {
      creds.refreshExpired = true;
      creds.refreshTokenExpireTime = 0;
      saveCreds(creds);
      console.log("[冲鸭QX] refreshToken 已失效(40003)");
    } else {
      console.log("[冲鸭QX] token 刷新失败: " + JSON.stringify(body).slice(0, 300));
    }
    return false;
  });
}

function ensureFreshToken(creds) {
  var now = serverNow();
  var tokenSoon = creds.tokenExpireTime && creds.tokenExpireTime <= now + 60 * 1000;
  var refreshValid = creds.refreshToken && !creds.refreshExpired && (!creds.refreshTokenExpireTime || creds.refreshTokenExpireTime > now + 5 * 1000);
  if (tokenSoon && refreshValid) return refreshCreds(creds);
  return Promise.resolve(true);
}

function apiCallWithRefresh(creds, path, payload, authCode) {
  return ensureFreshToken(creds).then(function () {
    return apiCall(creds, path, payload, authCode);
  }).then(function (res) {
    var body = res.data || {};
    var code = String(body.sub_code || body.code || "");
    if (code === "40001" || code === "40002") {
      return refreshCreds(creds).then(function (ok) {
        if (!ok) {
          return {
            statusCode: res.statusCode,
            headers: res.headers,
            text: res.text,
            data: { code: "40000", sub_code: "TOKEN_REFRESH_FAILED", sub_msg: "token 已过期且刷新失败，请重新打开冲鸭小程序" },
            refreshFailed: true
          };
        }
        return apiCall(creds, path, payload, authCode);
      });
    }
    return res;
  });
}

function captureRequestCreds(req) {
  var creds = loadCreds();
  var headers = req && req.headers ? req.headers : {};
  var auth = getHeader(headers, "authorization");
  var uid = getHeader(headers, "userId");
  if (auth) {
    var authExp = jwtExpiresMs(auth);
    var currentExp = creds.tokenExpireTime || jwtExpiresMs(creds.token);
    if (!creds.token || !currentExp || (authExp && authExp >= currentExp)) {
      creds.token = auth;
      if (authExp) creds.tokenExpireTime = authExp;
    }
  }
  if (uid) creds.userId = uid;
  saveCreds(creds);
  return creds;
}

function captureTokenBody(bodyText) {
  var parsed = parseJson(bodyText);
  if (!isOk(parsed) || !parsed.data || !parsed.data.token) return;
  var creds = loadCreds();
  applyTokenData(creds, parsed.data);
  saveCreds(creds);
  console.log("[冲鸭QX] 已同步 getToken 凭据，expireTime=" + creds.tokenExpireTime);
}

function captureKeyBody(bodyText) {
  var parsed = parseJson(bodyText);
  if (!isOk(parsed) || parsed.data === undefined || parsed.data === null) return;
  var key = "";
  if (typeof parsed.data === "string") key = parsed.data;
  else if (parsed.data.key) key = String(parsed.data.key);
  if (!key) return;
  var creds = loadCreds();
  creds.signKey = key;
  saveCreds(creds);
  console.log("[冲鸭QX] 已同步 signKey=" + key);
}

function absorbTaskList(state, tasks) {
  var safeTasks = [];
  for (var i = 0; i < tasks.length; i++) {
    if (isSafeTask(tasks[i])) safeTasks.push(tasks[i]);
  }
  var nextTasks = {};
  var nextOrder = [];
  for (var j = 0; j < safeTasks.length; j++) {
    var task = safeTasks[j];
    var id = String(task.taskId);
    var previous = state.tasks && state.tasks[id] ? state.tasks[id] : {};
    var browse = Number(task.taskBrowseTime);
    if (!isFinite(browse) || browse < 0) browse = 0;
    nextTasks[id] = {
      taskId: id,
      taskName: String(task.taskName || previous.taskName || ""),
      taskType: String(task.taskType || previous.taskType || ""),
      bizTaskType: String(task.bizTaskType || previous.bizTaskType || ""),
      browse: browse,
      status: previous.status || "pending",
      recordId: previous.recordId || "",
      signupAt: previous.signupAt || 0,
      waitUntil: previous.waitUntil || 0,
      statusChecks: previous.statusChecks || 0,
      authFailures: previous.authFailures || 0,
      error: previous.error || ""
    };
    nextOrder.push(id);
  }
  state.tasks = nextTasks;
  state.order = nextOrder;
  if (state.activeTaskId && !nextTasks[state.activeTaskId]) state.activeTaskId = "";
  return safeTasks;
}

function buildDriverTask(safeTasks) {
  var link = "alipays://platformapi/startapp?appId=" + APP_ID +
    "&page=pages/webview-t/index&query=" + encodeURIComponent("url=" + DRIVER_URL);
  var icon = "";
  if (safeTasks && safeTasks.length && safeTasks[0].icon) icon = String(safeTasks[0].icon);
  return {
    taskId: DRIVER_TASK_ID,
    needSignUp: true,
    taskName: "冲鸭一键任务",
    taskType: "BROWSER",
    bizTaskType: "WALK",
    taskBrowseTime: DRIVER_BROWSE_SECONDS,
    linkType: "ALIPAY_APPLET",
    link: link,
    source: "campaign",
    sceneId: SCENE_ID,
    isTop: 1,
    hotTask: 1,
    guideTaskFlag: false,
    taskStatus: null,
    taskExpands: null,
    prize: [],
    prizeId: "",
    prizeName: "本地自动完成安全任务",
    prizeType: "VIRTUAL_PRIZE",
    fixPrice: "",
    icon: icon,
    subTitle: "仅安全任务 · 纯本地执行",
    title: "一键完成今日任务",
    taskPopupTitle: "一键执行",
    buttonText: "去执行",
    sourceConfig: null,
    fuyaoTaskInfo: null,
    lunaSessionId: null,
    denghuoClickTime: null
  };
}

function countStatus(state, status) {
  var count = 0;
  for (var i = 0; i < state.order.length; i++) {
    var task = state.tasks[state.order[i]];
    if (task && task.status === status) count++;
  }
  return count;
}

function findNextPending(state) {
  for (var i = 0; i < state.order.length; i++) {
    var task = state.tasks[state.order[i]];
    if (task && task.status === "pending") return task;
  }
  return null;
}

function makeNextResponse(state, extra) {
  var doneCount = countStatus(state, "done");
  var failedCount = countStatus(state, "failed");
  var pendingCount = countStatus(state, "pending");
  var signedCount = countStatus(state, "signed");
  var total = state.order.length;
  var task = extra.task || null;
  var taskView = null;
  if (task) {
    taskView = {
      taskId: task.taskId,
      taskName: task.taskName,
      status: task.status,
      browse: task.browse,
      index: state.order.indexOf(task.taskId) + 1,
      total: total
    };
  }
  return {
    ok: extra.ok !== false,
    needAuth: extra.needAuth === true,
    done: extra.done === true,
    fatal: extra.fatal === true,
    message: extra.message || "",
    waitMs: extra.waitMs || 0,
    processed: doneCount + failedCount,
    total: total,
    doneCount: doneCount,
    failedCount: failedCount,
    pendingCount: pendingCount,
    signedCount: signedCount,
    signin: state.signin ? state.signin.status : "pending",
    task: taskView
  };
}

function handleSignin(creds, state) {
  if (state.signin && (state.signin.status === "done" || state.signin.status === "already")) {
    return Promise.resolve();
  }
  return apiCallWithRefresh(creds, "/gdbizweb/task/signin/query", { channelSource: CHANNEL_SOURCE }).then(function (res) {
    var body = res.data || {};
    if (!isOk(body)) {
      state.signin = { status: "failed", message: "签到查询失败: " + errorText(body) };
      return;
    }
    if (body.data && body.data.signinToday) {
      state.signin = { status: "already", message: "今日已签到" };
      return;
    }
    return apiCallWithRefresh(creds, "/gdbizweb/task/signin/execute/v3", { channelSource: CHANNEL_SOURCE }).then(function (execRes) {
      var execBody = execRes.data || {};
      if (isOk(execBody)) state.signin = { status: "done", message: "签到成功" };
      else state.signin = { status: "failed", message: "签到失败: " + errorText(execBody) };
    });
  });
}

function loadTasksFallback(creds, state) {
  return apiCallWithRefresh(creds, "/gdbizweb/task/list/query", {
    taskCenId: TASK_CEN_ID,
    sceneId: SCENE_ID
  }).then(function (res) {
    var body = res.data || {};
    if (isOk(body) && Array.isArray(body.data)) {
      absorbTaskList(state, body.data);
      return true;
    } else {
      console.log("[冲鸭QX] 无法加载任务列表: " + JSON.stringify(body).slice(0, 300));
      return false;
    }
  });
}

function processSignup(creds, state, authCode) {
  var task = findNextPending(state);
  if (!task) {
    return Promise.resolve(makeNextResponse(state, { ok: true, needAuth: false, done: true, message: "全部安全任务处理完成" }));
  }
  return apiCallWithRefresh(creds, "/gdbizweb/task/signup/V2", signupPayload(task), authCode).then(function (res) {
    var body = res.data || {};
    var recordId = "";
    if (isOk(body) && body.data) {
      if (typeof body.data === "object") recordId = body.data.taskRecordId ? String(body.data.taskRecordId) : "";
      else recordId = String(body.data);
    }
    if (recordId) {
      task.recordId = recordId;
      task.signupAt = Date.now();
      task.waitUntil = task.signupAt + (task.browse > 0 ? task.browse * 1000 + 1500 : 1000);
      task.status = "signed";
      task.statusChecks = 0;
      task.authFailures = 0;
      task.error = "";
      state.activeTaskId = task.taskId;
      saveState(state);
      var waitMs = Math.max(500, task.waitUntil - Date.now());
      return makeNextResponse(state, {
        ok: true,
        needAuth: false,
        done: false,
        waitMs: waitMs,
        message: "已报名: " + task.taskName,
        task: task
      });
    }
    if (String(body.sub_code) === "TOKEN_REFRESH_FAILED") {
      saveState(state);
      return makeNextResponse(state, {
        ok: false,
        fatal: true,
        needAuth: false,
        done: false,
        message: "token/refreshToken 已失效，请重新打开冲鸭小程序后重试",
        task: task
      });
    }
    if (isAuthCodeError(body)) {
      task.authFailures = (task.authFailures || 0) + 1;
      if (task.authFailures >= 3) {
        task.status = "failed";
        task.error = "authCode 连续失效: " + errorText(body);
      } else {
        task.error = "authCode 失效: " + errorText(body);
      }
      saveState(state);
      var next = findNextPending(state);
      if (next) {
        return makeNextResponse(state, {
          ok: true,
          needAuth: true,
          done: false,
          message: task.status === "failed" ? "任务失败，继续下一个: " + task.taskName : "authCode 已失效，重新取码",
          task: next
        });
      }
      return makeNextResponse(state, {
        ok: true,
        needAuth: false,
        done: true,
        message: "全部处理完成（有失败）",
        task: null
      });
    }
    task.status = "failed";
    task.error = isOk(body) ? "报名响应缺少 taskRecordId" : errorText(body);
    saveState(state);
    var nextTask = findNextPending(state);
    if (nextTask) {
      return makeNextResponse(state, {
        ok: true,
        needAuth: true,
        done: false,
        message: "报名失败，继续下一个: " + task.taskName + " (" + task.error + ")",
        task: nextTask
      });
    }
    return makeNextResponse(state, {
      ok: true,
      needAuth: false,
      done: true,
      message: "全部处理完成（有失败）",
      task: null
    });
  });
}

function pollActiveTask(creds, state) {
  var task = state.tasks[state.activeTaskId];
  if (!task) {
    state.activeTaskId = "";
    saveState(state);
    return Promise.resolve(makeNextResponse(state, { ok: true, needAuth: false, done: false, message: "活动任务已丢失，继续" }));
  }
  if (Date.now() < task.waitUntil) {
    return Promise.resolve(makeNextResponse(state, {
      ok: true,
      needAuth: false,
      done: false,
      waitMs: Math.max(300, task.waitUntil - Date.now()),
      message: "等待任务完成: " + task.taskName,
      task: task
    }));
  }
  var payload = {
    taskId: task.taskId,
    taskRecordId: task.recordId,
    taskCenId: TASK_CEN_ID,
    sceneId: SCENE_ID
  };
  return apiCallWithRefresh(creds, "/gdbizweb/task/status/query", payload).then(function (res) {
    var body = res.data || {};
    if (String(body.sub_code) === "TOKEN_REFRESH_FAILED") {
      saveState(state);
      return makeNextResponse(state, {
        ok: false,
        fatal: true,
        needAuth: false,
        done: false,
        message: "token/refreshToken 已失效，请重新打开冲鸭小程序后重试",
        task: task
      });
    }
    if (!isOk(body)) {
      task.statusChecks = (task.statusChecks || 0) + 1;
      task.error = "状态查询失败: " + errorText(body);
      if (task.statusChecks >= 5) {
        task.status = "failed";
        state.activeTaskId = "";
        saveState(state);
        var nextAfterError = findNextPending(state);
        if (nextAfterError) {
          return makeNextResponse(state, { ok: true, needAuth: true, done: false, message: "状态查询失败，继续下一个", task: nextAfterError });
        }
        return makeNextResponse(state, { ok: true, needAuth: false, done: true, message: "全部处理完成（有失败）" });
      }
      task.waitUntil = Date.now() + 1000;
      saveState(state);
      return makeNextResponse(state, { ok: true, needAuth: false, done: false, waitMs: 1000, message: "状态查询异常，稍后重试", task: task });
    }
    var vo = body.data && body.data.taskStatusVO ? body.data.taskStatusVO : {};
    var sendStatus = Number(vo.sendStatus);
    var status = Number(vo.status);
    if (sendStatus === 3) {
      task.status = "done";
      task.error = "";
      state.activeTaskId = "";
      saveState(state);
      var next = findNextPending(state);
      if (next) {
        return makeNextResponse(state, {
          ok: true,
          needAuth: true,
          done: false,
          message: "任务完成: " + task.taskName,
          task: next
        });
      }
      return makeNextResponse(state, { ok: true, needAuth: false, done: true, message: "全部安全任务处理完成" });
    }
    if (sendStatus === 4 || status === 3) {
      task.status = "failed";
      task.error = "任务未完成(sendStatus=" + sendStatus + ",status=" + status + ")";
      state.activeTaskId = "";
      saveState(state);
      var nextFailed = findNextPending(state);
      if (nextFailed) {
        return makeNextResponse(state, {
          ok: true,
          needAuth: true,
          done: false,
          message: "任务未完成，继续下一个: " + task.taskName,
          task: nextFailed
        });
      }
      return makeNextResponse(state, { ok: true, needAuth: false, done: true, message: "全部处理完成（有失败）" });
    }
    task.statusChecks = (task.statusChecks || 0) + 1;
    if (task.statusChecks >= 5) {
      task.status = "failed";
      task.error = "轮询5次仍未完成(sendStatus=" + sendStatus + ")";
      state.activeTaskId = "";
      saveState(state);
      var nextStillPending = findNextPending(state);
      if (nextStillPending) {
        return makeNextResponse(state, {
          ok: true,
          needAuth: true,
          done: false,
          message: "任务未完成，继续下一个: " + task.taskName,
          task: nextStillPending
        });
      }
      return makeNextResponse(state, { ok: true, needAuth: false, done: true, message: "全部处理完成（有失败）" });
    }
    task.waitUntil = Date.now() + 1000;
    saveState(state);
    return makeNextResponse(state, {
      ok: true,
      needAuth: false,
      done: false,
      waitMs: 1000,
      message: "等待任务完成: " + task.taskName + " (" + task.statusChecks + "/5)",
      task: task
    });
  });
}

async function handleNext(req) {
  var payload = parseJson(req && req.body ? req.body : "{}") || {};
  var authCode = payload.authCode ? String(payload.authCode).trim() : "";
  var creds = loadCreds();
  var state = loadState();
  try {
    if (state.order.length === 0) {
      var loaded = await loadTasksFallback(creds, state);
      if (!loaded) {
        return makeNextResponse(state, {
          ok: false,
          needAuth: false,
          done: false,
          message: "无法加载任务列表，请重新打开冲鸭任务页后重试"
        });
      }
    }
    if (!state.signin || (state.signin.status !== "done" && state.signin.status !== "already")) {
      await handleSignin(creds, state);
      saveState(state);
    }
    if (state.signin && state.signin.status === "failed" && /TOKEN_REFRESH_FAILED|token 已过期/i.test(state.signin.message || "")) {
      return makeNextResponse(state, {
        ok: false,
        fatal: true,
        needAuth: false,
        done: false,
        message: state.signin.message
      });
    }
    if (state.activeTaskId) {
      return await pollActiveTask(creds, state);
    }
    if (authCode) {
      return await processSignup(creds, state, authCode);
    }
    var next = findNextPending(state);
    if (next) {
      saveState(state);
      return makeNextResponse(state, {
        ok: true,
        needAuth: true,
        done: false,
        message: "准备报名: " + next.taskName,
        task: next
      });
    }
    saveState(state);
    return makeNextResponse(state, {
      ok: true,
      needAuth: false,
      done: true,
      message: "全部安全任务处理完成"
    });
  } catch (e) {
    console.log("[冲鸭QX] handleNext error: " + (e && e.stack ? e.stack : String(e)));
    saveState(state);
    return makeNextResponse(state, {
      ok: false,
      needAuth: false,
      done: false,
      message: "脚本异常: " + (e && e.message ? e.message : String(e))
    });
  }
}

function driverHtml() {
  var html = [];
  html.push("<!doctype html>");
  html.push("<html lang=\"zh-CN\"><head><meta charset=\"utf-8\">");
  html.push("<meta name=\"viewport\" content=\"width=device-width,initial-scale=1,maximum-scale=1,user-scalable=no\">");
  html.push("<title>冲鸭本地自动化</title>");
  html.push("<script src=\"https://appx/web-view.min.js\"></script>");
  html.push("<style>");
  html.push("html,body{margin:0;padding:0;background:#f5f7fa;color:#1f2937;font-family:-apple-system,BlinkMacSystemFont,'PingFang SC','Helvetica Neue',Arial,sans-serif;}");
  html.push(".wrap{max-width:560px;margin:0 auto;padding:28px 18px 36px;box-sizing:border-box;}");
  html.push("h1{font-size:22px;margin:0 0 16px;font-weight:700;}");
  html.push(".status{font-size:15px;line-height:1.5;min-height:24px;margin-bottom:14px;color:#111827;}");
  html.push(".bar{height:10px;background:#e5e7eb;border-radius:999px;overflow:hidden;margin-bottom:8px;}");
  html.push(".progress{height:100%;width:0%;background:#2563eb;border-radius:999px;transition:width .25s ease;}");
  html.push(".counts{font-size:13px;color:#4b5563;margin-bottom:16px;}");
  html.push(".log{background:#fff;border:1px solid #e5e7eb;border-radius:12px;padding:12px;min-height:180px;max-height:46vh;overflow:auto;font-size:13px;line-height:1.55;}");
  html.push(".log div{padding:3px 0;border-bottom:1px solid #f3f4f6;word-break:break-word;}");
  html.push(".log div:last-child{border-bottom:0;}");
  html.push("button{display:block;width:100%;margin-top:16px;padding:12px 16px;border:0;border-radius:12px;background:#111827;color:#fff;font-size:15px;font-weight:600;}");
  html.push("</style></head><body><div class=\"wrap\">");
  html.push("<h1>冲鸭本地自动化</h1>");
  html.push("<div id=\"status\" class=\"status\">正在初始化…</div>");
  html.push("<div class=\"bar\"><div id=\"progress\" class=\"progress\"></div></div>");
  html.push("<div id=\"counts\" class=\"counts\">已完成 0 / 0</div>");
  html.push("<div id=\"log\" class=\"log\"></div>");
  html.push("<button id=\"retry\" type=\"button\">重新开始</button>");
  html.push("</div><script>");
  html.push("(function(){");
  html.push("var NEXT_URL=" + JSON.stringify(NEXT_URL) + ";");
  html.push("var busy=false,awaitingAuth=false,authTimer=null,finished=false,retryCount=0;");
  html.push("function el(id){return document.getElementById(id);}");
  html.push("function setText(id,text){var e=el(id);if(e)e.textContent=String(text);}");
  html.push("function addLog(text){var box=el('log');if(!box)return;var row=document.createElement('div');row.textContent=String(text);box.appendChild(row);box.scrollTop=box.scrollHeight;}");
  html.push("function signinLabel(v){if(v==='done')return '已签到';if(v==='already')return '今日已签到';if(v==='failed')return '签到失败';return '处理中';}");
  html.push("function updateProgress(d){var total=Number(d.total||0),processed=Number(d.processed||0),pct=total>0?Math.round(processed*100/total):(d.done?100:0);if(pct<0)pct=0;if(pct>100)pct=100;var bar=el('progress');if(bar&&bar.style)bar.style.width=pct+'%';setText('counts','已完成 '+Number(d.doneCount||0)+' / '+total+'，失败 '+Number(d.failedCount||0)+'，签到：'+signinLabel(d.signin));}");
  html.push("function unwrap(raw){if(!raw)return {};var list=[];if(raw.detail!==undefined){list.push(raw.detail);if(raw.detail&&raw.detail.message!==undefined)list.push(raw.detail.message);if(raw.detail&&raw.detail.data!==undefined)list.push(raw.detail.data);}if(raw.data!==undefined)list.push(raw.data);list.push(raw);for(var i=0;i<list.length;i++){var v=list[i];if(Array.isArray(v)&&v.length)v=v[0];if(typeof v==='string'){try{v=JSON.parse(v);}catch(e){continue;}}if(v&&typeof v==='object'&&(v.type||v.event))return v;}return {};}");
  html.push("function onMiniMessage(raw){var m=unwrap(raw);var type=String(m.type||m.event||'');if(type==='authcode')return;if(type!=='authCode')return;if(!awaitingAuth)return;awaitingAuth=false;if(authTimer){clearTimeout(authTimer);authTimer=null;}var d=m.data||{};var code=typeof d==='string'?d:(d.authCode||d.code||m.authCode||'');if(!code){addLog('小程序没有返回 authCode，准备重试');setTimeout(function(){requestNext({});},600);return;}addLog('已获取新鲜 authCode（已隐藏）');requestNext({authCode:String(code)});}");
  html.push("function attachBridge(){if(!window.my)return false;try{window.my.onMessage=onMiniMessage;return true;}catch(e){return false;}}");
  html.push("function sendBridge(msg){if(!window.my||typeof window.my.postMessage!=='function')return false;try{window.my.postMessage(msg);return true;}catch(e){return false;}}");
  html.push("function requestAuthCode(task){if(awaitingAuth||finished)return;if(!attachBridge()||!window.my||typeof window.my.postMessage!=='function'){setText('status','等待小程序通信桥…');setTimeout(function(){requestAuthCode(task);},400);return;}awaitingAuth=true;setText('status','正在获取新鲜 authCode'+(task&&task.taskName?'：'+task.taskName:''));var ok=sendBridge({type:'getAuthCode'});if(!ok){awaitingAuth=false;setTimeout(function(){requestNext({});},800);return;}authTimer=setTimeout(function(){authTimer=null;if(!awaitingAuth)return;awaitingAuth=false;addLog('获取 authCode 超时，准备重试');setTimeout(function(){requestNext({});},800);},12000);}");
  html.push("function requestNext(payload){if(busy||finished)return;busy=true;fetch(NEXT_URL,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(payload||{})}).then(function(r){return r.text();}).then(function(text){var data;try{data=JSON.parse(text);}catch(e){throw new Error('响应不是 JSON: '+String(text).slice(0,120));}busy=false;handleNext(data);}).catch(function(err){busy=false;retryCount++;addLog('请求失败：'+(err&&err.message?err.message:String(err)));if(retryCount<=5){setText('status','脚本或网络异常，重试中…');setTimeout(function(){requestNext({});},1500);}else{finished=true;setText('status','连续失败，已停止');}});}");
  html.push("function handleNext(d){if(d.message)addLog(d.message);if(d.ok===false){updateProgress(d);setText('status',d.message||'执行失败');if(d.fatal){finished=true;return;}retryCount++;if(retryCount<=5){setTimeout(function(){requestNext({});},2500);}else{finished=true;setText('status','连续失败，已停止');}return;}retryCount=0;updateProgress(d);if(d.done){finished=true;setText('status',d.message||'全部完成');return;}if(d.needAuth){requestAuthCode(d.task);return;}var wait=Number(d.waitMs||0);if(wait<300)wait=300;setText('status',d.message||'处理中…');setTimeout(function(){requestNext({});},wait);}");
  html.push("function start(){if(finished)return;attachBridge();var tries=0;var timer=setInterval(function(){if(attachBridge()||++tries>=20){clearInterval(timer);if(window.my&&typeof window.my.postMessage==='function')sendBridge({type:'ready'});requestNext({});}},100);}");
  html.push("if(window.addEventListener){window.addEventListener('message',function(e){onMiniMessage(e);},false);}");
  html.push("var retryBtn=el('retry');if(retryBtn&&retryBtn.addEventListener){retryBtn.addEventListener('click',function(){window.location.reload();},false);}");
  html.push("if(document.readyState==='complete'){setTimeout(start,100);}else if(window.addEventListener){window.addEventListener('load',function(){setTimeout(start,100);},false);}else{setTimeout(start,100);}");
  html.push("})();");
  html.push("</script></body></html>");
  return html.join("\n");
}

function echoHtml(html) {
  return {
    status: "HTTP/1.1 200 OK",
    headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store" },
    body: html
  };
}

function echoJson(obj) {
  return {
    status: "HTTP/1.1 200 OK",
    headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" },
    body: JSON.stringify(obj)
  };
}

async function handleTaskListResponse() {
  var parsed = parseJson($response && $response.body ? $response.body : "");
  if (!parsed || !isOk(parsed) || !Array.isArray(parsed.data)) {
    $done({});
    return;
  }
  var reqBody = parseJson($request && $request.body ? $request.body : "{}") || {};
  if (reqBody.taskCenId && reqBody.taskCenId !== TASK_CEN_ID) {
    $done({});
    return;
  }
  if (reqBody.sceneId && reqBody.sceneId !== SCENE_ID) {
    $done({});
    return;
  }
  var state = loadState();
  captureServerTime($request && $request.headers, $response && $response.headers);
  captureRequestCreds($request);
  var safeTasks = absorbTaskList(state, parsed.data);
  saveState(state);
  var filtered = [];
  for (var i = 0; i < parsed.data.length; i++) {
    if (parsed.data[i] && parsed.data[i].taskId !== DRIVER_TASK_ID) filtered.push(parsed.data[i]);
  }
  parsed.data = filtered;
  parsed.data.unshift(buildDriverTask(safeTasks));
  $done({ body: JSON.stringify(parsed) });
}

(async function () {
  try {
    var url = ($request && $request.url) || "";
    var executor = ($environment && $environment.executor) || "";
    if (executor === "rewrite-echo-response") {
      if (url.indexOf("/qx/chongya-driver.html") >= 0) $done(echoHtml(driverHtml()));
      else $done({});
      return;
    }
    if (executor === "rewrite-analyze-echo-response") {
      if (url.indexOf("/qx/chongya/next") >= 0) {
        var nextResp = await handleNext($request);
        $done(echoJson(nextResp));
      } else {
        $done({});
      }
      return;
    }
    if (executor === "rewrite-response-body") {
      if (url.indexOf("/gdbizweb/task/list/query") >= 0) {
        await handleTaskListResponse();
        return;
      }
      if (url.indexOf("/goduck/getToken") >= 0) {
        captureServerTime($request && $request.headers, $response && $response.headers);
        captureTokenBody($response && $response.body);
        $done({});
        return;
      }
      if (url.indexOf("/gdbizweb/query/key") >= 0) {
        captureServerTime($request && $request.headers, $response && $response.headers);
        captureKeyBody($response && $response.body);
        $done({});
        return;
      }
      $done({});
      return;
    }
    $done({});
  } catch (e) {
    console.log("[冲鸭QX] error " + (e && e.stack ? e.stack : String(e)));
    var exec = ($environment && $environment.executor) || "";
    if (exec === "rewrite-echo-response" || exec === "rewrite-analyze-echo-response") {
      $done(echoJson({
        ok: false,
        needAuth: false,
        done: false,
        fatal: true,
        message: "QX 脚本错误: " + (e && e.message ? e.message : String(e))
      }));
    } else {
      $done({});
    }
  }
})();
