"use strict";
(() => {
  // ../../node_modules/workbox-core/_version.js
  try {
    self["workbox:core:7.4.0"] && _();
  } catch {
  }

  // ../../node_modules/workbox-core/models/messages/messageGenerator.js
  var fallback = (code, ...args) => {
    let msg = code;
    return args.length > 0 && (msg += ` :: ${JSON.stringify(args)}`), msg;
  };
  var messageGenerator = fallback;

  // ../../node_modules/workbox-core/_private/WorkboxError.js
  var WorkboxError = class extends Error {
    /**
     *
     * @param {string} errorCode The error code that
     * identifies this particular error.
     * @param {Object=} details Any relevant arguments
     * that will help developers identify issues should
     * be added as a key on the context object.
     */
    constructor(errorCode, details) {
      let message = messageGenerator(errorCode, details);
      super(message), this.name = errorCode, this.details = details;
    }
  };

  // ../../node_modules/idb/build/wrap-idb-value.js
  var instanceOfAny = (object, constructors) => constructors.some((c) => object instanceof c), idbProxyableTypes, cursorAdvanceMethods;
  function getIdbProxyableTypes() {
    return idbProxyableTypes || (idbProxyableTypes = [
      IDBDatabase,
      IDBObjectStore,
      IDBIndex,
      IDBCursor,
      IDBTransaction
    ]);
  }
  function getCursorAdvanceMethods() {
    return cursorAdvanceMethods || (cursorAdvanceMethods = [
      IDBCursor.prototype.advance,
      IDBCursor.prototype.continue,
      IDBCursor.prototype.continuePrimaryKey
    ]);
  }
  var cursorRequestMap = /* @__PURE__ */ new WeakMap(), transactionDoneMap = /* @__PURE__ */ new WeakMap(), transactionStoreNamesMap = /* @__PURE__ */ new WeakMap(), transformCache = /* @__PURE__ */ new WeakMap(), reverseTransformCache = /* @__PURE__ */ new WeakMap();
  function promisifyRequest(request) {
    let promise = new Promise((resolve, reject) => {
      let unlisten = () => {
        request.removeEventListener("success", success), request.removeEventListener("error", error);
      }, success = () => {
        resolve(wrap(request.result)), unlisten();
      }, error = () => {
        reject(request.error), unlisten();
      };
      request.addEventListener("success", success), request.addEventListener("error", error);
    });
    return promise.then((value) => {
      value instanceof IDBCursor && cursorRequestMap.set(value, request);
    }).catch(() => {
    }), reverseTransformCache.set(promise, request), promise;
  }
  function cacheDonePromiseForTransaction(tx) {
    if (transactionDoneMap.has(tx))
      return;
    let done = new Promise((resolve, reject) => {
      let unlisten = () => {
        tx.removeEventListener("complete", complete), tx.removeEventListener("error", error), tx.removeEventListener("abort", error);
      }, complete = () => {
        resolve(), unlisten();
      }, error = () => {
        reject(tx.error || new DOMException("AbortError", "AbortError")), unlisten();
      };
      tx.addEventListener("complete", complete), tx.addEventListener("error", error), tx.addEventListener("abort", error);
    });
    transactionDoneMap.set(tx, done);
  }
  var idbProxyTraps = {
    get(target, prop, receiver) {
      if (target instanceof IDBTransaction) {
        if (prop === "done")
          return transactionDoneMap.get(target);
        if (prop === "objectStoreNames")
          return target.objectStoreNames || transactionStoreNamesMap.get(target);
        if (prop === "store")
          return receiver.objectStoreNames[1] ? void 0 : receiver.objectStore(receiver.objectStoreNames[0]);
      }
      return wrap(target[prop]);
    },
    set(target, prop, value) {
      return target[prop] = value, !0;
    },
    has(target, prop) {
      return target instanceof IDBTransaction && (prop === "done" || prop === "store") ? !0 : prop in target;
    }
  };
  function replaceTraps(callback) {
    idbProxyTraps = callback(idbProxyTraps);
  }
  function wrapFunction(func) {
    return func === IDBDatabase.prototype.transaction && !("objectStoreNames" in IDBTransaction.prototype) ? function(storeNames, ...args) {
      let tx = func.call(unwrap(this), storeNames, ...args);
      return transactionStoreNamesMap.set(tx, storeNames.sort ? storeNames.sort() : [storeNames]), wrap(tx);
    } : getCursorAdvanceMethods().includes(func) ? function(...args) {
      return func.apply(unwrap(this), args), wrap(cursorRequestMap.get(this));
    } : function(...args) {
      return wrap(func.apply(unwrap(this), args));
    };
  }
  function transformCachableValue(value) {
    return typeof value == "function" ? wrapFunction(value) : (value instanceof IDBTransaction && cacheDonePromiseForTransaction(value), instanceOfAny(value, getIdbProxyableTypes()) ? new Proxy(value, idbProxyTraps) : value);
  }
  function wrap(value) {
    if (value instanceof IDBRequest)
      return promisifyRequest(value);
    if (transformCache.has(value))
      return transformCache.get(value);
    let newValue = transformCachableValue(value);
    return newValue !== value && (transformCache.set(value, newValue), reverseTransformCache.set(newValue, value)), newValue;
  }
  var unwrap = (value) => reverseTransformCache.get(value);

  // ../../node_modules/idb/build/index.js
  function openDB(name, version, { blocked, upgrade, blocking, terminated } = {}) {
    let request = indexedDB.open(name, version), openPromise = wrap(request);
    return upgrade && request.addEventListener("upgradeneeded", (event) => {
      upgrade(wrap(request.result), event.oldVersion, event.newVersion, wrap(request.transaction), event);
    }), blocked && request.addEventListener("blocked", (event) => blocked(
      // Casting due to https://github.com/microsoft/TypeScript-DOM-lib-generator/pull/1405
      event.oldVersion,
      event.newVersion,
      event
    )), openPromise.then((db) => {
      terminated && db.addEventListener("close", () => terminated()), blocking && db.addEventListener("versionchange", (event) => blocking(event.oldVersion, event.newVersion, event));
    }).catch(() => {
    }), openPromise;
  }
  var readMethods = ["get", "getKey", "getAll", "getAllKeys", "count"], writeMethods = ["put", "add", "delete", "clear"], cachedMethods = /* @__PURE__ */ new Map();
  function getMethod(target, prop) {
    if (!(target instanceof IDBDatabase && !(prop in target) && typeof prop == "string"))
      return;
    if (cachedMethods.get(prop))
      return cachedMethods.get(prop);
    let targetFuncName = prop.replace(/FromIndex$/, ""), useIndex = prop !== targetFuncName, isWrite = writeMethods.includes(targetFuncName);
    if (
      // Bail if the target doesn't exist on the target. Eg, getAll isn't in Edge.
      !(targetFuncName in (useIndex ? IDBIndex : IDBObjectStore).prototype) || !(isWrite || readMethods.includes(targetFuncName))
    )
      return;
    let method = async function(storeName, ...args) {
      let tx = this.transaction(storeName, isWrite ? "readwrite" : "readonly"), target2 = tx.store;
      return useIndex && (target2 = target2.index(args.shift())), (await Promise.all([
        target2[targetFuncName](...args),
        isWrite && tx.done
      ]))[0];
    };
    return cachedMethods.set(prop, method), method;
  }
  replaceTraps((oldTraps) => ({
    ...oldTraps,
    get: (target, prop, receiver) => getMethod(target, prop) || oldTraps.get(target, prop, receiver),
    has: (target, prop) => !!getMethod(target, prop) || oldTraps.has(target, prop)
  }));

  // ../../node_modules/workbox-background-sync/_version.js
  try {
    self["workbox:background-sync:7.4.0"] && _();
  } catch {
  }

  // ../../node_modules/workbox-background-sync/lib/QueueDb.js
  var DB_VERSION = 3, DB_NAME = "workbox-background-sync", REQUEST_OBJECT_STORE_NAME = "requests", QUEUE_NAME_INDEX = "queueName", QueueDb = class {
    constructor() {
      this._db = null;
    }
    /**
     * Add QueueStoreEntry to underlying db.
     *
     * @param {UnidentifiedQueueStoreEntry} entry
     */
    async addEntry(entry) {
      let tx = (await this.getDb()).transaction(REQUEST_OBJECT_STORE_NAME, "readwrite", {
        durability: "relaxed"
      });
      await tx.store.add(entry), await tx.done;
    }
    /**
     * Returns the first entry id in the ObjectStore.
     *
     * @return {number | undefined}
     */
    async getFirstEntryId() {
      let cursor = await (await this.getDb()).transaction(REQUEST_OBJECT_STORE_NAME).store.openCursor();
      return cursor?.value.id;
    }
    /**
     * Get all the entries filtered by index
     *
     * @param queueName
     * @return {Promise<QueueStoreEntry[]>}
     */
    async getAllEntriesByQueueName(queueName) {
      let results = await (await this.getDb()).getAllFromIndex(REQUEST_OBJECT_STORE_NAME, QUEUE_NAME_INDEX, IDBKeyRange.only(queueName));
      return results || new Array();
    }
    /**
     * Returns the number of entries filtered by index
     *
     * @param queueName
     * @return {Promise<number>}
     */
    async getEntryCountByQueueName(queueName) {
      return (await this.getDb()).countFromIndex(REQUEST_OBJECT_STORE_NAME, QUEUE_NAME_INDEX, IDBKeyRange.only(queueName));
    }
    /**
     * Deletes a single entry by id.
     *
     * @param {number} id the id of the entry to be deleted
     */
    async deleteEntry(id) {
      await (await this.getDb()).delete(REQUEST_OBJECT_STORE_NAME, id);
    }
    /**
     *
     * @param queueName
     * @returns {Promise<QueueStoreEntry | undefined>}
     */
    async getFirstEntryByQueueName(queueName) {
      return await this.getEndEntryFromIndex(IDBKeyRange.only(queueName), "next");
    }
    /**
     *
     * @param queueName
     * @returns {Promise<QueueStoreEntry | undefined>}
     */
    async getLastEntryByQueueName(queueName) {
      return await this.getEndEntryFromIndex(IDBKeyRange.only(queueName), "prev");
    }
    /**
     * Returns either the first or the last entries, depending on direction.
     * Filtered by index.
     *
     * @param {IDBCursorDirection} direction
     * @param {IDBKeyRange} query
     * @return {Promise<QueueStoreEntry | undefined>}
     * @private
     */
    async getEndEntryFromIndex(query, direction) {
      let cursor = await (await this.getDb()).transaction(REQUEST_OBJECT_STORE_NAME).store.index(QUEUE_NAME_INDEX).openCursor(query, direction);
      return cursor?.value;
    }
    /**
     * Returns an open connection to the database.
     *
     * @private
     */
    async getDb() {
      return this._db || (this._db = await openDB(DB_NAME, DB_VERSION, {
        upgrade: this._upgradeDb
      })), this._db;
    }
    /**
     * Upgrades QueueDB
     *
     * @param {IDBPDatabase<QueueDBSchema>} db
     * @param {number} oldVersion
     * @private
     */
    _upgradeDb(db, oldVersion) {
      oldVersion > 0 && oldVersion < DB_VERSION && db.objectStoreNames.contains(REQUEST_OBJECT_STORE_NAME) && db.deleteObjectStore(REQUEST_OBJECT_STORE_NAME), db.createObjectStore(REQUEST_OBJECT_STORE_NAME, {
        autoIncrement: !0,
        keyPath: "id"
      }).createIndex(QUEUE_NAME_INDEX, QUEUE_NAME_INDEX, { unique: !1 });
    }
  };

  // ../../node_modules/workbox-background-sync/lib/QueueStore.js
  var QueueStore = class {
    /**
     * Associates this instance with a Queue instance, so entries added can be
     * identified by their queue name.
     *
     * @param {string} queueName
     */
    constructor(queueName) {
      this._queueName = queueName, this._queueDb = new QueueDb();
    }
    /**
     * Append an entry last in the queue.
     *
     * @param {Object} entry
     * @param {Object} entry.requestData
     * @param {number} [entry.timestamp]
     * @param {Object} [entry.metadata]
     */
    async pushEntry(entry) {
      delete entry.id, entry.queueName = this._queueName, await this._queueDb.addEntry(entry);
    }
    /**
     * Prepend an entry first in the queue.
     *
     * @param {Object} entry
     * @param {Object} entry.requestData
     * @param {number} [entry.timestamp]
     * @param {Object} [entry.metadata]
     */
    async unshiftEntry(entry) {
      let firstId = await this._queueDb.getFirstEntryId();
      firstId ? entry.id = firstId - 1 : delete entry.id, entry.queueName = this._queueName, await this._queueDb.addEntry(entry);
    }
    /**
     * Removes and returns the last entry in the queue matching the `queueName`.
     *
     * @return {Promise<QueueStoreEntry|undefined>}
     */
    async popEntry() {
      return this._removeEntry(await this._queueDb.getLastEntryByQueueName(this._queueName));
    }
    /**
     * Removes and returns the first entry in the queue matching the `queueName`.
     *
     * @return {Promise<QueueStoreEntry|undefined>}
     */
    async shiftEntry() {
      return this._removeEntry(await this._queueDb.getFirstEntryByQueueName(this._queueName));
    }
    /**
     * Returns all entries in the store matching the `queueName`.
     *
     * @param {Object} options See {@link workbox-background-sync.Queue~getAll}
     * @return {Promise<Array<Object>>}
     */
    async getAll() {
      return await this._queueDb.getAllEntriesByQueueName(this._queueName);
    }
    /**
     * Returns the number of entries in the store matching the `queueName`.
     *
     * @param {Object} options See {@link workbox-background-sync.Queue~size}
     * @return {Promise<number>}
     */
    async size() {
      return await this._queueDb.getEntryCountByQueueName(this._queueName);
    }
    /**
     * Deletes the entry for the given ID.
     *
     * WARNING: this method does not ensure the deleted entry belongs to this
     * queue (i.e. matches the `queueName`). But this limitation is acceptable
     * as this class is not publicly exposed. An additional check would make
     * this method slower than it needs to be.
     *
     * @param {number} id
     */
    async deleteEntry(id) {
      await this._queueDb.deleteEntry(id);
    }
    /**
     * Removes and returns the first or last entry in the queue (based on the
     * `direction` argument) matching the `queueName`.
     *
     * @return {Promise<QueueStoreEntry|undefined>}
     * @private
     */
    async _removeEntry(entry) {
      return entry && await this.deleteEntry(entry.id), entry;
    }
  };

  // ../../node_modules/workbox-background-sync/lib/StorableRequest.js
  var serializableProperties = [
    "method",
    "referrer",
    "referrerPolicy",
    "mode",
    "credentials",
    "cache",
    "redirect",
    "integrity",
    "keepalive"
  ], StorableRequest = class _StorableRequest {
    /**
     * Converts a Request object to a plain object that can be structured
     * cloned or JSON-stringified.
     *
     * @param {Request} request
     * @return {Promise<StorableRequest>}
     */
    static async fromRequest(request) {
      let requestData = {
        url: request.url,
        headers: {}
      };
      request.method !== "GET" && (requestData.body = await request.clone().arrayBuffer());
      for (let [key, value] of request.headers.entries())
        requestData.headers[key] = value;
      for (let prop of serializableProperties)
        request[prop] !== void 0 && (requestData[prop] = request[prop]);
      return new _StorableRequest(requestData);
    }
    /**
     * Accepts an object of request data that can be used to construct a
     * `Request` but can also be stored in IndexedDB.
     *
     * @param {Object} requestData An object of request data that includes the
     *     `url` plus any relevant properties of
     *     [requestInit]{@link https://fetch.spec.whatwg.org/#requestinit}.
     */
    constructor(requestData) {
      requestData.mode === "navigate" && (requestData.mode = "same-origin"), this._requestData = requestData;
    }
    /**
     * Returns a deep clone of the instances `_requestData` object.
     *
     * @return {Object}
     */
    toObject() {
      let requestData = Object.assign({}, this._requestData);
      return requestData.headers = Object.assign({}, this._requestData.headers), requestData.body && (requestData.body = requestData.body.slice(0)), requestData;
    }
    /**
     * Converts this instance to a Request.
     *
     * @return {Request}
     */
    toRequest() {
      return new Request(this._requestData.url, this._requestData);
    }
    /**
     * Creates and returns a deep clone of the instance.
     *
     * @return {StorableRequest}
     */
    clone() {
      return new _StorableRequest(this.toObject());
    }
  };

  // ../../node_modules/workbox-background-sync/Queue.js
  var TAG_PREFIX = "workbox-background-sync", MAX_RETENTION_TIME = 1440 * 7, queueNames = /* @__PURE__ */ new Set(), convertEntry = (queueStoreEntry) => {
    let queueEntry = {
      request: new StorableRequest(queueStoreEntry.requestData).toRequest(),
      timestamp: queueStoreEntry.timestamp
    };
    return queueStoreEntry.metadata && (queueEntry.metadata = queueStoreEntry.metadata), queueEntry;
  }, Queue = class {
    /**
     * Creates an instance of Queue with the given options
     *
     * @param {string} name The unique name for this queue. This name must be
     *     unique as it's used to register sync events and store requests
     *     in IndexedDB specific to this instance. An error will be thrown if
     *     a duplicate name is detected.
     * @param {Object} [options]
     * @param {Function} [options.onSync] A function that gets invoked whenever
     *     the 'sync' event fires. The function is invoked with an object
     *     containing the `queue` property (referencing this instance), and you
     *     can use the callback to customize the replay behavior of the queue.
     *     When not set the `replayRequests()` method is called.
     *     Note: if the replay fails after a sync event, make sure you throw an
     *     error, so the browser knows to retry the sync event later.
     * @param {number} [options.maxRetentionTime=7 days] The amount of time (in
     *     minutes) a request may be retried. After this amount of time has
     *     passed, the request will be deleted from the queue.
     * @param {boolean} [options.forceSyncFallback=false] If `true`, instead
     *     of attempting to use background sync events, always attempt to replay
     *     queued request at service worker startup. Most folks will not need
     *     this, unless you explicitly target a runtime like Electron that
     *     exposes the interfaces for background sync, but does not have a working
     *     implementation.
     */
    constructor(name, { forceSyncFallback, onSync, maxRetentionTime } = {}) {
      if (this._syncInProgress = !1, this._requestsAddedDuringSync = !1, queueNames.has(name))
        throw new WorkboxError("duplicate-queue-name", { name });
      queueNames.add(name), this._name = name, this._onSync = onSync || this.replayRequests, this._maxRetentionTime = maxRetentionTime || MAX_RETENTION_TIME, this._forceSyncFallback = !!forceSyncFallback, this._queueStore = new QueueStore(this._name), this._addSyncListener();
    }
    /**
     * @return {string}
     */
    get name() {
      return this._name;
    }
    /**
     * Stores the passed request in IndexedDB (with its timestamp and any
     * metadata) at the end of the queue.
     *
     * @param {QueueEntry} entry
     * @param {Request} entry.request The request to store in the queue.
     * @param {Object} [entry.metadata] Any metadata you want associated with the
     *     stored request. When requests are replayed you'll have access to this
     *     metadata object in case you need to modify the request beforehand.
     * @param {number} [entry.timestamp] The timestamp (Epoch time in
     *     milliseconds) when the request was first added to the queue. This is
     *     used along with `maxRetentionTime` to remove outdated requests. In
     *     general you don't need to set this value, as it's automatically set
     *     for you (defaulting to `Date.now()`), but you can update it if you
     *     don't want particular requests to expire.
     */
    async pushRequest(entry) {
      await this._addRequest(entry, "push");
    }
    /**
     * Stores the passed request in IndexedDB (with its timestamp and any
     * metadata) at the beginning of the queue.
     *
     * @param {QueueEntry} entry
     * @param {Request} entry.request The request to store in the queue.
     * @param {Object} [entry.metadata] Any metadata you want associated with the
     *     stored request. When requests are replayed you'll have access to this
     *     metadata object in case you need to modify the request beforehand.
     * @param {number} [entry.timestamp] The timestamp (Epoch time in
     *     milliseconds) when the request was first added to the queue. This is
     *     used along with `maxRetentionTime` to remove outdated requests. In
     *     general you don't need to set this value, as it's automatically set
     *     for you (defaulting to `Date.now()`), but you can update it if you
     *     don't want particular requests to expire.
     */
    async unshiftRequest(entry) {
      await this._addRequest(entry, "unshift");
    }
    /**
     * Removes and returns the last request in the queue (along with its
     * timestamp and any metadata). The returned object takes the form:
     * `{request, timestamp, metadata}`.
     *
     * @return {Promise<QueueEntry | undefined>}
     */
    async popRequest() {
      return this._removeRequest("pop");
    }
    /**
     * Removes and returns the first request in the queue (along with its
     * timestamp and any metadata). The returned object takes the form:
     * `{request, timestamp, metadata}`.
     *
     * @return {Promise<QueueEntry | undefined>}
     */
    async shiftRequest() {
      return this._removeRequest("shift");
    }
    /**
     * Returns all the entries that have not expired (per `maxRetentionTime`).
     * Any expired entries are removed from the queue.
     *
     * @return {Promise<Array<QueueEntry>>}
     */
    async getAll() {
      let allEntries = await this._queueStore.getAll(), now = Date.now(), unexpiredEntries = [];
      for (let entry of allEntries) {
        let maxRetentionTimeInMs = this._maxRetentionTime * 60 * 1e3;
        now - entry.timestamp > maxRetentionTimeInMs ? await this._queueStore.deleteEntry(entry.id) : unexpiredEntries.push(convertEntry(entry));
      }
      return unexpiredEntries;
    }
    /**
     * Returns the number of entries present in the queue.
     * Note that expired entries (per `maxRetentionTime`) are also included in this count.
     *
     * @return {Promise<number>}
     */
    async size() {
      return await this._queueStore.size();
    }
    /**
     * Adds the entry to the QueueStore and registers for a sync event.
     *
     * @param {Object} entry
     * @param {Request} entry.request
     * @param {Object} [entry.metadata]
     * @param {number} [entry.timestamp=Date.now()]
     * @param {string} operation ('push' or 'unshift')
     * @private
     */
    async _addRequest({ request, metadata, timestamp = Date.now() }, operation) {
      let entry = {
        requestData: (await StorableRequest.fromRequest(request.clone())).toObject(),
        timestamp
      };
      switch (metadata && (entry.metadata = metadata), operation) {
        case "push":
          await this._queueStore.pushEntry(entry);
          break;
        case "unshift":
          await this._queueStore.unshiftEntry(entry);
          break;
      }
      this._syncInProgress ? this._requestsAddedDuringSync = !0 : await this.registerSync();
    }
    /**
     * Removes and returns the first or last (depending on `operation`) entry
     * from the QueueStore that's not older than the `maxRetentionTime`.
     *
     * @param {string} operation ('pop' or 'shift')
     * @return {Object|undefined}
     * @private
     */
    async _removeRequest(operation) {
      let now = Date.now(), entry;
      switch (operation) {
        case "pop":
          entry = await this._queueStore.popEntry();
          break;
        case "shift":
          entry = await this._queueStore.shiftEntry();
          break;
      }
      if (entry) {
        let maxRetentionTimeInMs = this._maxRetentionTime * 60 * 1e3;
        return now - entry.timestamp > maxRetentionTimeInMs ? this._removeRequest(operation) : convertEntry(entry);
      } else
        return;
    }
    /**
     * Loops through each request in the queue and attempts to re-fetch it.
     * If any request fails to re-fetch, it's put back in the same position in
     * the queue (which registers a retry for the next sync event).
     */
    async replayRequests() {
      let entry;
      for (; entry = await this.shiftRequest(); )
        try {
          await fetch(entry.request.clone());
        } catch {
          throw await this.unshiftRequest(entry), new WorkboxError("queue-replay-failed", { name: this._name });
        }
    }
    /**
     * Registers a sync event with a tag unique to this instance.
     */
    async registerSync() {
      if ("sync" in self.registration && !this._forceSyncFallback)
        try {
          await self.registration.sync.register(`${TAG_PREFIX}:${this._name}`);
        } catch {
        }
    }
    /**
     * In sync-supporting browsers, this adds a listener for the sync event.
     * In non-sync-supporting browsers, or if _forceSyncFallback is true, this
     * will retry the queue on service worker startup.
     *
     * @private
     */
    _addSyncListener() {
      "sync" in self.registration && !this._forceSyncFallback ? self.addEventListener("sync", (event) => {
        if (event.tag === `${TAG_PREFIX}:${this._name}`) {
          let syncComplete = async () => {
            this._syncInProgress = !0;
            let syncError;
            try {
              await this._onSync({ queue: this });
            } catch (error) {
              if (error instanceof Error)
                throw syncError = error, syncError;
            } finally {
              this._requestsAddedDuringSync && !(syncError && !event.lastChance) && await this.registerSync(), this._syncInProgress = !1, this._requestsAddedDuringSync = !1;
            }
          };
          event.waitUntil(syncComplete());
        }
      }) : this._onSync({ queue: this });
    }
    /**
     * Returns the set of queue names. This is primarily used to reset the list
     * of queue names in tests.
     *
     * @return {Set<string>}
     *
     * @private
     */
    static get _queueNames() {
      return queueNames;
    }
  };

  // src/lib/offline/channel.ts
  var OUTBOX_CHANNEL_NAME = "lce-outbox-sync";
  function postOutboxChange(clientUuid, state) {
    if (!(typeof BroadcastChannel > "u"))
      try {
        let channel = new BroadcastChannel(OUTBOX_CHANNEL_NAME);
        channel.postMessage({
          type: "outbox-changed",
          clientUuid,
          state
        }), channel.close();
      } catch {
      }
  }

  // src/lib/offline/db.ts
  var PUBLIC_DB_NAME = "lce-public";
  var FORM_CACHE_STORE = "formCache", OUTBOX_STORE = "outbox";
  var dbPromise = null;
  function requestResult(request) {
    return new Promise((resolve, reject) => {
      request.onsuccess = () => resolve(request.result), request.onerror = () => reject(request.error ?? new Error("Local storage request failed."));
    });
  }
  function transactionDone(transaction) {
    return new Promise((resolve, reject) => {
      transaction.oncomplete = () => resolve(), transaction.onerror = () => reject(transaction.error ?? new Error("Local storage transaction failed.")), transaction.onabort = () => reject(transaction.error ?? new Error("Local storage transaction aborted."));
    });
  }
  function openPublicDb() {
    return typeof indexedDB > "u" ? Promise.reject(new Error("IndexedDB is unavailable.")) : dbPromise || (dbPromise = new Promise((resolve, reject) => {
      let request;
      try {
        request = indexedDB.open(PUBLIC_DB_NAME, 1);
      } catch (error) {
        dbPromise = null, reject(error);
        return;
      }
      request.onupgradeneeded = () => {
        let database = request.result;
        database.objectStoreNames.contains(FORM_CACHE_STORE) || database.createObjectStore(FORM_CACHE_STORE, { keyPath: "cacheKey" }), database.objectStoreNames.contains(OUTBOX_STORE) || database.createObjectStore(OUTBOX_STORE, { keyPath: "client_uuid" });
      }, request.onsuccess = () => {
        let database = request.result;
        database.onversionchange = () => {
          database.close(), dbPromise = null;
        }, resolve(database);
      }, request.onerror = () => {
        dbPromise = null, reject(request.error ?? new Error("Could not open local storage."));
      };
    }), dbPromise);
  }
  async function deleteStoreValue(storeName, key) {
    let transaction = (await openPublicDb()).transaction(storeName, "readwrite");
    transaction.objectStore(storeName).delete(key), await transactionDone(transaction);
  }
  async function getAllStoreValues(storeName) {
    let transaction = (await openPublicDb()).transaction(storeName, "readonly"), request = transaction.objectStore(storeName).getAll(), [result] = await Promise.all([requestResult(request), transactionDone(transaction)]);
    return result ?? [];
  }
  function normalizeOutboxEntry(entry) {
    return {
      ...entry,
      nextAttemptAt: entry.nextAttemptAt ?? null,
      leaseId: entry.leaseId ?? null,
      leaseUntil: entry.leaseUntil ?? null
    };
  }
  function createLeaseId() {
    return typeof crypto < "u" && typeof crypto.randomUUID == "function" ? crypto.randomUUID() : `lease-${Date.now()}-${Math.random().toString(36).slice(2)}`;
  }
  function deleteOutboxEntry(clientUuid) {
    return deleteStoreValue(OUTBOX_STORE, clientUuid);
  }
  async function listOutboxEntries() {
    return (await getAllStoreValues(OUTBOX_STORE)).map(normalizeOutboxEntry).sort(
      (left, right) => left.createdAt.localeCompare(right.createdAt) || left.client_uuid.localeCompare(right.client_uuid)
    );
  }
  async function claimOutboxEntry(clientUuid, options = {}) {
    let database = await openPublicDb(), nowMs = options.nowMs ?? Date.now(), leaseMs = options.leaseMs ?? 3e4, leaseId = options.leaseId ?? createLeaseId();
    return new Promise((resolve, reject) => {
      let transaction = database.transaction(OUTBOX_STORE, "readwrite"), store = transaction.objectStore(OUTBOX_STORE), request = store.get(clientUuid), claimed = null;
      request.onsuccess = () => {
        let raw = request.result;
        if (!raw) return;
        let entry = normalizeOutboxEntry(raw);
        if (entry.state !== "queued") return;
        let leaseUntilMs = entry.leaseUntil ? Date.parse(entry.leaseUntil) : Number.NaN;
        if (Number.isFinite(leaseUntilMs) && leaseUntilMs > nowMs) return;
        let nextAttemptMs = entry.nextAttemptAt ? Date.parse(entry.nextAttemptAt) : Number.NaN;
        Number.isFinite(nextAttemptMs) && nextAttemptMs > nowMs || (claimed = {
          ...entry,
          attempts: entry.attempts + 1,
          lastAttemptAt: new Date(nowMs).toISOString(),
          leaseId,
          leaseUntil: new Date(nowMs + leaseMs).toISOString()
        }, store.put(claimed));
      }, request.onerror = () => {
        reject(request.error ?? new Error("Could not read queued response."));
      }, transaction.oncomplete = () => resolve(claimed), transaction.onerror = () => {
        reject(
          transaction.error ?? new Error("Local storage transaction failed.")
        );
      }, transaction.onabort = () => {
        reject(
          transaction.error ?? new Error("Local storage transaction aborted.")
        );
      };
    });
  }
  async function finalizeOutboxEntry(clientUuid, leaseId, patch) {
    let database = await openPublicDb();
    return new Promise((resolve, reject) => {
      let transaction = database.transaction(OUTBOX_STORE, "readwrite"), store = transaction.objectStore(OUTBOX_STORE), request = store.get(clientUuid), finalized = null;
      request.onsuccess = () => {
        let raw = request.result;
        if (!raw) return;
        let entry = normalizeOutboxEntry(raw);
        entry.leaseId === leaseId && (finalized = {
          ...entry,
          state: patch.state,
          lastError: patch.lastError,
          nextAttemptAt: patch.nextAttemptAt,
          leaseId: null,
          leaseUntil: null
        }, store.put(finalized));
      }, request.onerror = () => {
        reject(request.error ?? new Error("Could not read queued response."));
      }, transaction.oncomplete = () => resolve(finalized), transaction.onerror = () => {
        reject(
          transaction.error ?? new Error("Local storage transaction failed.")
        );
      }, transaction.onabort = () => {
        reject(
          transaction.error ?? new Error("Local storage transaction aborted.")
        );
      };
    });
  }

  // src/lib/offline/transport.ts
  var API_URL = "http://localhost:4000".replace(/\/$/, ""), ApiError = class extends Error {
    constructor(message, code, status, details, retryAfterMs) {
      super(message), this.name = "ApiError", this.code = code, this.status = status, this.details = details, this.retryAfterMs = retryAfterMs;
    }
  };
  function parseRetryAfterMs(value) {
    if (!value) return;
    let seconds = Number(value);
    if (Number.isFinite(seconds) && seconds >= 0) return seconds * 1e3;
    let retryAt = Date.parse(value);
    if (!Number.isNaN(retryAt)) return Math.max(0, retryAt - Date.now());
  }
  var SUBMIT_TIMEOUT_MS = 15e3;
  function buildSubmissionPayload(source) {
    let payload = {
      client_uuid: source.client_uuid,
      data: source.data
    };
    return source.qrToken && (payload.qr_token = source.qrToken), payload;
  }
  async function postPublicLead(campaignId, submission, signal) {
    let response;
    try {
      response = await fetch(
        `${API_URL}/api/public/campaigns/${encodeURIComponent(campaignId)}/leads`,
        {
          method: "POST",
          headers: {
            Accept: "application/json",
            "Content-Type": "application/json"
          },
          body: JSON.stringify(submission),
          signal
        }
      );
    } catch (error) {
      throw error instanceof DOMException && error.name === "AbortError" ? error : new ApiError(
        "Could not reach the server. Check your connection and try again.",
        "NETWORK_ERROR",
        0
      );
    }
    let text = await response.text(), payload = null;
    if (text)
      try {
        payload = JSON.parse(text);
      } catch {
        payload = null;
      }
    if (!response.ok) {
      let envelope = payload;
      throw new ApiError(
        envelope?.error?.message ?? `Request failed with status ${response.status}.`,
        envelope?.error?.code ?? "REQUEST_FAILED",
        response.status,
        envelope?.error?.details,
        parseRetryAfterMs(response.headers.get("Retry-After"))
      );
    }
    return payload;
  }
  async function submitLeadCore(source, signal) {
    let controller = new AbortController(), timedOut = !1, onExternalAbort = () => controller.abort();
    signal && (signal.aborted ? controller.abort() : signal.addEventListener("abort", onExternalAbort, { once: !0 }));
    let timeout = setTimeout(() => {
      timedOut = !0, controller.abort();
    }, SUBMIT_TIMEOUT_MS);
    try {
      let { lead } = await postPublicLead(
        source.campaignId,
        buildSubmissionPayload(source),
        controller.signal
      );
      return { kind: "confirmed", lead };
    } catch (error) {
      if (signal?.aborted)
        throw error instanceof DOMException && error.name === "AbortError" ? error : new DOMException("Aborted", "AbortError");
      return timedOut ? {
        kind: "retryable",
        message: "The request timed out. We'll try again automatically.",
        retryAfterMs: null
      } : error instanceof ApiError ? error.status === 0 || error.status === 408 || error.status === 429 || error.status >= 500 ? {
        kind: "retryable",
        message: error.message || "Couldn't send your details. We'll try again.",
        retryAfterMs: error.retryAfterMs ?? null
      } : {
        kind: "needs_attention",
        message: error.status === 404 || error.status === 410 ? error.code === "QR_INACTIVE" ? "This QR code is no longer active. Ask the admissions team for the current code." : "This form is no longer available." : error.status === 400 && error.code === "VALIDATION_ERROR" ? "Some details are no longer accepted. Reopen the form and review them before sending again." : error.status === 400 && error.code === "INVALID_QR_TOKEN" ? "This QR code is no longer valid for this form. Ask the admissions team for the current code." : error.message || "Some details could not be accepted.",
        code: error.code,
        status: error.status,
        details: error.details
      } : {
        kind: "retryable",
        message: error instanceof Error && error.message ? error.message : "Couldn't send your details. Check your connection and try again.",
        retryAfterMs: null
      };
    } finally {
      clearTimeout(timeout), signal?.removeEventListener("abort", onExternalAbort);
    }
  }

  // src/lib/offline/sync-core.ts
  var BASE_BACKOFF_MS = 2e3, MAX_BACKOFF_MS = 3e4;
  function nextBackoffDelayMs(attempts) {
    let exponent = Math.max(0, attempts - 1);
    return Math.min(MAX_BACKOFF_MS, BASE_BACKOFF_MS * 2 ** exponent);
  }
  function fallbackRetryableMessage(error) {
    return error instanceof Error && error.message ? error.message : "Couldn't send your details. Check your connection and try again.";
  }
  function remainingRetryDelay(entries, nowMs) {
    if (entries.length === 0) return null;
    let earliestFuture = Number.POSITIVE_INFINITY, hasDueEntry = !1;
    for (let entry of entries) {
      let dueMs = entry.nextAttemptAt ? Date.parse(entry.nextAttemptAt) : Number.NaN;
      if (!Number.isFinite(dueMs) || dueMs <= nowMs) {
        hasDueEntry = !0;
        continue;
      }
      dueMs < earliestFuture && (earliestFuture = dueMs);
    }
    return hasDueEntry ? nextBackoffDelayMs(1) : Number.isFinite(earliestFuture) ? Math.max(250, earliestFuture - nowMs) : nextBackoffDelayMs(1);
  }
  async function runOutboxSyncCore(options) {
    let emit = options.emit ?? (() => {
    }), now = options.now ?? (() => Date.now()), queued = (await listOutboxEntries()).filter((entry) => entry.state === "queued");
    if (queued.length === 0)
      return emit({ type: "sync-end", queuedCount: 0 }), {
        context: options.context,
        queuedCount: 0,
        retryDelayMs: null,
        processedCount: 0,
        stoppedOnRetryable: !1
      };
    emit({ type: "sync-start" });
    let processedCount = 0, stoppedOnRetryable = !1, retryDelayMs = null;
    for (let listedEntry of queued) {
      let entryNowMs = now(), nextAttemptMs = listedEntry.nextAttemptAt ? Date.parse(listedEntry.nextAttemptAt) : Number.NaN;
      if (Number.isFinite(nextAttemptMs) && nextAttemptMs > entryNowMs)
        continue;
      let claimed = await claimOutboxEntry(listedEntry.client_uuid, {
        nowMs: entryNowMs,
        leaseMs: options.leaseMs
      });
      if (!claimed) continue;
      processedCount += 1, emit({ type: "attempt", entry: claimed });
      let outcome;
      try {
        outcome = await submitLeadCore(claimed);
      } catch (error) {
        outcome = {
          kind: "retryable",
          message: fallbackRetryableMessage(error),
          retryAfterMs: null
        };
      }
      let finishedAtMs = now();
      if (outcome.kind === "confirmed") {
        try {
          await deleteOutboxEntry(claimed.client_uuid);
        } catch {
        }
        emit({ type: "confirmed", entry: claimed, lead: outcome.lead });
        continue;
      }
      let leaseId = claimed.leaseId ?? "";
      if (outcome.kind === "retryable") {
        let delayMs = outcome.retryAfterMs != null ? Math.max(0, Math.round(outcome.retryAfterMs)) : nextBackoffDelayMs(claimed.attempts), nextAttemptAt = new Date(finishedAtMs + delayMs).toISOString(), stored2 = null, finalizeFailed2 = !1;
        try {
          stored2 = await finalizeOutboxEntry(claimed.client_uuid, leaseId, {
            state: "queued",
            lastError: outcome.message,
            nextAttemptAt
          });
        } catch {
          finalizeFailed2 = !0;
        }
        stored2 ? emit({
          type: "queued",
          entry: stored2,
          message: outcome.message,
          retryAfterMs: outcome.retryAfterMs
        }) : finalizeFailed2 && emit({
          type: "queued",
          entry: {
            ...claimed,
            state: "queued",
            lastError: outcome.message,
            nextAttemptAt,
            leaseId: null,
            leaseUntil: null
          },
          message: outcome.message,
          retryAfterMs: outcome.retryAfterMs
        }), retryDelayMs = delayMs, stoppedOnRetryable = !0;
        break;
      }
      let stored = null, finalizeFailed = !1;
      try {
        stored = await finalizeOutboxEntry(claimed.client_uuid, leaseId, {
          state: "needs_attention",
          lastError: outcome.message,
          nextAttemptAt: null
        });
      } catch {
        finalizeFailed = !0;
      }
      stored ? emit({
        type: "needs_attention",
        entry: stored,
        message: outcome.message
      }) : finalizeFailed && emit({
        type: "needs_attention",
        entry: {
          ...claimed,
          state: "needs_attention",
          lastError: outcome.message,
          nextAttemptAt: null,
          leaseId: null,
          leaseUntil: null
        },
        message: outcome.message
      });
    }
    let remainingQueued = [];
    try {
      remainingQueued = (await listOutboxEntries()).filter(
        (entry) => entry.state === "queued"
      );
    } catch {
      remainingQueued = [];
    }
    let queuedCount = remainingQueued.length;
    return retryDelayMs === null && queuedCount > 0 && (retryDelayMs = remainingRetryDelay(remainingQueued, now())), emit({ type: "sync-end", queuedCount }), {
      context: options.context,
      queuedCount,
      retryDelayMs,
      processedCount,
      stoppedOnRetryable
    };
  }

  // src/sw/public-sw.ts
  var sw = self, SHELL_CACHE = "lce-public-shell-v1", ASSET_CACHE = "lce-public-assets-v1", OUTBOX_QUEUE_NAME = "lce-lead-outbox", OUTBOX_SYNC_TAG = `workbox-background-sync:${OUTBOX_QUEUE_NAME}`, OFFLINE_HTML = `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <meta name="theme-color" content="#0b1428" />
  <title>Public form · Lead Capture Engine</title>
  <style>
    * { box-sizing: border-box; }
    body { margin: 0; min-height: 100vh; display: grid; place-items: center; padding: 24px; background: #0b1428; color: #f4f7ff; font-family: ui-sans-serif, system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif; }
    main { width: min(100%, 420px); padding: 28px 22px; border-radius: 22px; border: 1px solid rgba(255,255,255,0.12); background: rgba(255,255,255,0.06); text-align: center; }
    p.eyebrow { margin: 0 0 10px; font-size: 11px; letter-spacing: 0.1em; text-transform: uppercase; color: #9fb0d0; font-weight: 700; }
    h1 { margin: 0; font-size: 25px; line-height: 1.2; font-weight: 800; }
    p.copy { margin: 14px 0 0; color: #b9c6e2; font-size: 14px; line-height: 1.55; }
    button { margin-top: 22px; min-height: 44px; padding: 0 20px; border: 0; border-radius: 12px; background: #ffffff; color: #0b1428; font: inherit; font-weight: 700; cursor: pointer; }
  </style>
</head>
<body>
  <main>
    <p class="eyebrow">OFFLINE</p>
    <h1>Connect to the internet once to load this form</h1>
    <p class="copy">Once this form has loaded once on this device, it can keep working if the connection drops.</p>
    <button type="button" onclick="location.reload()">Retry</button>
  </main>
</body>
</html>`;
  function normalizeUrl(raw) {
    try {
      let url = new URL(raw, sw.location.origin);
      return url.origin !== sw.location.origin ? null : url.origin + url.pathname + url.search;
    } catch {
      return null;
    }
  }
  function assetKey(raw) {
    let normalized = normalizeUrl(raw);
    if (!normalized) return null;
    let url = new URL(normalized);
    return isAllowedAssetPath(url.pathname) ? url.origin + url.pathname : null;
  }
  function isForbiddenPath(pathname) {
    return pathname.startsWith("/api/") || pathname.startsWith("/dashboard") || pathname.startsWith("/login");
  }
  function isAllowedAssetPath(pathname) {
    return pathname.startsWith("/_next/static/") || pathname.startsWith("/media/") && !pathname.endsWith(".mp4") || pathname === "/f/manifest.webmanifest" || pathname === "/f/icon.svg";
  }
  function isAllowedPagePath(pathname) {
    return pathname.startsWith("/f/") && pathname !== "/f/sw.js" && !isForbiddenPath(pathname);
  }
  function extractStaticUrls(html) {
    let matches = html.match(/\/_next\/static\/[^"'\\\s<>]+/g) || [], urls = [];
    for (let match of matches) {
      let key = assetKey(match);
      key && !urls.includes(key) && urls.push(key);
    }
    return urls;
  }
  async function cacheAssetUrls(urls) {
    let assets = await caches.open(ASSET_CACHE), unique = Array.from(new Set(urls));
    await Promise.allSettled(
      unique.map(async (raw) => {
        let key = assetKey(raw);
        if (key)
          try {
            if (await assets.match(key)) return;
            let response = await fetch(key, { credentials: "same-origin" });
            response && response.ok && await assets.put(key, response);
          } catch {
          }
      })
    );
  }
  async function handleCacheUrls(urls) {
    let shell = await caches.open(SHELL_CACHE), assetUrls = [];
    for (let raw of urls) {
      if (typeof raw != "string") continue;
      let normalized = normalizeUrl(raw);
      if (!normalized) continue;
      let url = new URL(normalized);
      if (!(isForbiddenPath(url.pathname) || url.pathname === "/f/sw.js")) {
        if (isAllowedAssetPath(url.pathname)) {
          let key = assetKey(url.href);
          key && assetUrls.push(key);
          continue;
        }
        if (isAllowedPagePath(url.pathname))
          try {
            let response = await fetch(normalized, {
              cache: "no-store",
              credentials: "same-origin"
            });
            if (response && response.ok) {
              let htmlCopy = response.clone();
              try {
                await shell.put(normalized, response);
              } catch {
              }
              let html = await htmlCopy.text();
              assetUrls.push(...extractStaticUrls(html));
            }
          } catch {
          }
      }
    }
    await cacheAssetUrls(assetUrls);
  }
  async function cacheFirstAsset(request) {
    let assets = await caches.open(ASSET_CACHE), key = assetKey(request.url);
    if (key) {
      let cached = await assets.match(key);
      if (cached) return cached;
    }
    let response = await fetch(request);
    if (response && response.ok && key)
      try {
        await assets.put(key, response.clone());
      } catch {
      }
    return response;
  }
  async function networkFirstPage(request, event) {
    let shell = await caches.open(SHELL_CACHE), key = normalizeUrl(request.url);
    try {
      let response = await fetch(request);
      if (response && response.ok && key)
        try {
          let htmlCopy = response.clone();
          await shell.put(key, response.clone());
          let html = await htmlCopy.text(), assetUrls = extractStaticUrls(html);
          if (assetUrls.length > 0) {
            let task = cacheAssetUrls(assetUrls);
            event && typeof event.waitUntil == "function" ? event.waitUntil(task) : await task;
          }
        } catch {
        }
      return response;
    } catch {
      if (key) {
        let cached = await shell.match(key);
        if (cached) return cached;
      }
      return new Response(OFFLINE_HTML, {
        status: 200,
        headers: {
          "Content-Type": "text/html; charset=utf-8",
          "Cache-Control": "no-store"
        }
      });
    }
  }
  async function handleBackgroundSync() {
    if (typeof navigator < "u" && navigator.onLine === !1)
      throw new Error("Offline; background sync will retry when the connection returns.");
    let result = await runOutboxSyncCore({
      context: "service-worker",
      emit: (event) => {
        (event.type === "confirmed" || event.type === "queued" || event.type === "needs_attention") && postOutboxChange(event.entry.client_uuid, event.type);
      }
    });
    if (result.queuedCount > 0 || result.stoppedOnRetryable)
      throw new Error("Queued responses are still waiting to send.");
  }
  var outboxQueue = new Queue(OUTBOX_QUEUE_NAME, {
    onSync: async () => {
      await handleBackgroundSync();
    }
  });
  sw.addEventListener("install", () => {
    sw.skipWaiting();
  });
  sw.addEventListener("activate", (event) => {
    event.waitUntil(
      (async () => {
        try {
          let keys = await caches.keys();
          await Promise.all(
            keys.filter(
              (key) => key.startsWith("lce-public-") && key !== SHELL_CACHE && key !== ASSET_CACHE
            ).map((key) => caches.delete(key))
          );
        } catch {
        }
        await sw.clients.claim();
      })()
    );
  });
  sw.addEventListener("message", (event) => {
    let data = event.data;
    if (!data || typeof data != "object") return;
    let message = data;
    if (message.type === "REGISTER_OUTBOX_SYNC") {
      event.waitUntil(
        (async () => {
          try {
            await outboxQueue.registerSync();
          } catch {
          }
        })()
      );
      return;
    }
    message.type !== "CACHE_URLS" || !Array.isArray(message.urls) || event.waitUntil(handleCacheUrls(message.urls));
  });
  sw.addEventListener("fetch", (event) => {
    let request = event.request;
    if (request.method !== "GET") return;
    let url;
    try {
      url = new URL(request.url);
    } catch {
      return;
    }
    if (url.origin !== sw.location.origin) return;
    let pathname = url.pathname;
    if (!(isForbiddenPath(pathname) || pathname === "/f/sw.js")) {
      if (isAllowedAssetPath(pathname)) {
        event.respondWith(cacheFirstAsset(request));
        return;
      }
      request.mode === "navigate" && isAllowedPagePath(pathname) && event.respondWith(networkFirstPage(request, event));
    }
  });
})();
