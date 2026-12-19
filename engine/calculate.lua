-- ExileLab adapter for the original Path of Building Community PoE2 engine.
-- No damage formulas are replicated here.
local originalDofile = dofile
function dofile(path)
  local f = assert(io.open(path, "rb"))
  local source = f:read("*a"); f:close()
  if source:sub(1,2) == "#@" then
    return assert(loadstring((source:gsub("^#@[^\n]*\n", "")), "@"..path))()
  end
  return originalDofile(path)
end

dofile("HeadlessWrapper.lua")
assert(build and loadBuildFromXML, "PoB2 initialization failed")
local json = require("dkjson")
local request, _, err = json.decode(io.read("*a"), 1, json.null)
assert(request and not err, "Invalid request")
local function safe(value, seen, depth)
  local t = type(value)
  if t == "number" then
    if value ~= value then return "NaN" end
    if value == math.huge then return "Infinity" end
    if value == -math.huge then return "-Infinity" end
    return value
  elseif t == "string" or t == "boolean" then return value
  elseif t ~= "table" or depth > 8 or seen[value] then return nil end
  seen[value] = true
  local result = {}
  for k,v in pairs(value) do
    if (type(k)=="string" or type(k)=="number") and k ~= "item" and k ~= "actor" and k ~= "skill" and k ~= "activeSkill" and k ~= "modDB" and k ~= "parent" and k ~= "build" and k ~= "env" then
      local x = safe(v,seen,depth+1)
      if x ~= nil then result[k] = x end
    end
  end
  seen[value] = nil
  return result
end
local function clean(v) return safe(v,{},0) end
local function report()
  loadBuildFromXML(request.xml, "ExileLab")
  assert(build and build.calcsTab and build.calcsTab.mainOutput, "Build could not be loaded")
  local groups = build.skillsTab.socketGroupList
  if request.group then
    assert(groups[request.group], "Unknown skill group")
    assert(groups[request.group].enabled, "Disabled skill group")
    build.mainSocketGroup = request.group
    build.calcsTab.input.skill_number = request.group
  end
  local conf = build.configTab
  for key,value in pairs(request.overrides or {}) do
    if value == json.null then
      conf.input[key] = nil
      conf.configSets[conf.activeConfigSetId].placeholder[key] = nil
    else
      conf.input[key] = value
    end
  end
  conf:BuildModList()
  wipeGlobalCache()
  build.calcsTab:BuildOutput()
  local tab = build.calcsTab
  local env = tab.mainEnv
  local group = build.mainSocketGroup
  local skill = groups[group]
  local active = env.player.mainSkill and env.player.mainSkill.activeEffect
  return {
    engineVersion = launch.versionNumber,
    mainGroup = group,
    skill = active and active.grantedEffect and active.grantedEffect.name or (skill and skill.displayLabel),
    config = clean(conf.input),
    placeholders = clean(conf.configSets[conf.activeConfigSetId].placeholder),
    calcsSelection = clean(tab.input),
    output = clean(tab.mainOutput),
    calcsOutput = clean(tab.calcsOutput),
    breakdown = clean(tab.calcsEnv.player.breakdown),
    enemyOutput = clean(env.enemy and env.enemy.output),
    enemyLevel = conf.enemyLevel,
  }
end
local success, result = pcall(report)
if not success then io.stderr:write(tostring(result).."\n"); os.exit(1) end
local encoded = json.encode(result)
assert(encoded, "Could not encode output")
io.write("\nEXILELAB_RESULT\n", encoded, "\n")
