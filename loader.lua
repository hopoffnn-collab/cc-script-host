-- public build
-- loader stub

local PUBLIC_BUILD = true
local CHANNEL = "stable"
local BUILD_ID = "a7f3c91e"

local function log(msg)
    pcall(function()
        print("[loader] " .. tostring(msg))
    end)
end

log("init " .. BUILD_ID)
log("channel " .. CHANNEL)

local function fetch(url)
    local ok, res = pcall(function()
        return game:HttpGet(url)
    end)
    if not ok then
        log("fetch failed")
        return nil
    end
    return res
end

local function run(src)
    if type(src) ~= "string" or #src < 10 then
        log("empty payload")
        return
    end
    local fn, err = loadstring(src)
    if not fn then
        log("compile err")
        return
    end
    pcall(fn)
end

log("ready")

-- random noise
local _a = math.random(1000, 9999)
local _b = os.time() % 997
local _c = {_a, _b, _a + _b, _a * 2}
for i = 1, #_c do
    _c[i] = _c[i] + math.floor(math.sin(i) * 10)
end

local function noop()
    return true
end

noop()
log("done")
