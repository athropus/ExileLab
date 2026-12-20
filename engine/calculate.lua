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
  local selectedGroup = groups[build.mainSocketGroup]
  if request.selection then
    local sel = request.selection
    local list = selectedGroup.displaySkillList or {}
    local chosen = assert(list[sel.active], "Unknown active skill")
    local effect = chosen.activeEffect
    local granted = effect.grantedEffect
    local source = effect.srcInstance
    selectedGroup.mainActiveSkill = sel.active
    selectedGroup.mainActiveSkillCalcs = sel.active
    if sel.part then
      assert(granted.parts and granted.parts[sel.part], "Unknown skill part")
      source.skillPart = sel.part
      source.skillPartCalcs = sel.part
    end
    if sel.statSet then
      assert(granted.statSets and granted.statSets[sel.statSet], "Unknown stat set")
      source.statSet = source.statSet or {}
      source.statSetCalcs = source.statSetCalcs or {}
      source.statSet[granted.id] = sel.statSet
      source.statSetCalcs[granted.id] = sel.statSet
    end
    wipeGlobalCache()
    tab:BuildOutput()
  end
  local env = tab.mainEnv
  local group = build.mainSocketGroup
  local skill = groups[group]
  local mainSkill = env.player.mainSkill
  local active = mainSkill and mainSkill.activeEffect
  local function describeGroup(g)
    local entries = {}
    for i, sk in ipairs(g and g.displaySkillList or {}) do
      local a = sk.activeEffect
      local ge = a and a.grantedEffect
      if ge then
        local parts, statSets = {}, {}
        for j,p in ipairs(ge.parts or {}) do parts[j] = {index=j,label=p.name or tostring(j)} end
        for j,p in ipairs(ge.statSets or {}) do statSets[j] = {index=j,label=p.label or tostring(j)} end
        entries[i] = {index=i, id=ge.id, name=ge.name, parts=parts, statSets=statSets}
      end
    end
    return entries
  end
  local function selectionOf(e, g, suffix)
    local sk = e and e.player and e.player.mainSkill
    local a = sk and sk.activeEffect
    local ge = a and a.grantedEffect
    local inst = a and a.srcInstance
    local sets = inst and inst["statSet"..suffix]
    return {active=g and g["mainActiveSkill"..suffix] or 1, name=ge and ge.name,
      id=ge and ge.id, part=sk and sk.skillPart or 1,
      statSet=ge and sets and sets[ge.id] or 1, weaponSet=e and e.weaponSet,
      partName=ge and ge.parts and ge.parts[sk.skillPart or 1] and ge.parts[sk.skillPart or 1].name,
      flags=clean(sk and sk.skillFlags), skillData=clean(sk and sk.skillData)}
  end
  return {
    engineVersion = launch.versionNumber,
    mainGroup = group,
    skillSelection = selectionOf(env, skill, ""),
    calcsSkillSelection = selectionOf(tab.calcsEnv, skill, "Calcs"),
    availableSkills = describeGroup(skill),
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
