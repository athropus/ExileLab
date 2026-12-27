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
  local scenarioResult
  if request.scenario then
    local directory=assert(arg[0]:match("^(.*[/\\])"), "Missing adapter path")
    local scenario=dofile(directory.."scenario.lua")
    local passives=dofile(directory.."passives.lua")
    local previousSkill=tab.mainEnv.player.mainSkill.activeEffect.grantedEffect.id
    scenarioResult=scenario.apply(request.scenario,build,passives)
    assert(build.mainSocketGroup==request.group,"Main skill changed during simulation")
    assert(tab.mainEnv.player.mainSkill.activeEffect.grantedEffect.id==previousSkill,"Active skill changed during simulation")
    scenario.finish(scenarioResult,build)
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
    local effective = a and a["statSet"..suffix]
    return {active=g and g["mainActiveSkill"..suffix] or 1, name=ge and ge.name,
      id=ge and ge.id, part=sk and sk.skillPart or 1,
      statSet=effective and effective.index or ge and sets and sets[ge.id] or 1, weaponSet=e and e.weaponSet,
      partName=ge and ge.parts and ge.parts[sk.skillPart or 1] and ge.parts[sk.skillPart or 1].name,
      flags=clean(effective and effective.skillFlags or sk and sk.skillFlags), skillData=clean(sk and sk.skillData)}
  end
  if request.passive then
    local directory=assert(arg[0]:match("^(.*[/\\])"), "Missing adapter path")
    local passives=dofile(directory.."passives.lua")
    local initialSelection=selectionOf(env,skill,"")
    local result=passives.run(request.passive,build)
    return {
      engineVersion=launch.versionNumber,mainGroup=group,skill=initialSelection.name,
      skillSelection=initialSelection,config=clean(conf.input),enemyLevel=conf.enemyLevel,
      output=result.after or result.baseline,passive=clean(result),
    }
  end
  local configWarnings={}
  if (conf.input.enemyIsBoss=="Pinnacle" or conf.input.enemyIsBoss=="Uber") and conf.input.enemyLevel and conf.input.enemyLevel<82 then
    configWarnings[#configWarnings+1]="Configuração importada: Pinnacle/Uber abaixo do nível 82. Não representa um chefe final."
  end
  if conf.input.FlickerStrikeBypassCD and active and active.grantedEffect and active.grantedEffect.name=="Flicker Strike" then
    configWarnings[#configWarnings+1]="Flicker Strike com bypass de recarga: dano contínuo pressupõe cargas disponíveis."
  end
  if (tab.mainOutput.PowerCharges or 0)>(tab.mainOutput.PowerChargesMax or 0) then
    configWarnings[#configWarnings+1]="Cargas forçadas acima do limite."
  end
  local marketResult
  if request.market and request.market.audit then
    local directory=assert(arg[0]:match("^(.*[/\\])"))
    local audited=dofile(directory.."market.lua").compare(build,request.market)
    return {engineVersion=launch.versionNumber, mainGroup=group,skill=active.grantedEffect.name,
      skillSelection=selectionOf(env,skill,""), availableSkills=describeGroup(skill),
      configWarnings=configWarnings,market=audited,output=audited.baseline}
  elseif request.market then
    local m = request.market
    local slot = assert(build.itemsTab.slots[m.slot], "Unknown market slot")
    local calcFunc, base = tab:GetMiscCalculator()
    local keys = {"TotalDPS","CombinedDPS","FullDPS","AverageDamage","Speed","HitChance","CritChance","PreEffectiveCritChance","CritMultiplier","FreezeBuildupAvg","ElectrocuteBuildupAvg","ShockChance","CurrentShock","CurrentChill","Life","EnergyShield","TotalEHP","Evasion","EvadeChance","DeflectChance","Armour","Mana","ManaRegenRecovery","ManaLeechRateTotal","ManaOnHit","ManaOnKill","ManaOnHitRate","ManaPerSecondCost","ManaCost","Spirit","SpiritUnreserved","SpiritReserved","Str","Dex","Int","ReqStr","ReqDex","ReqInt","ReqStrString","ReqDexString","ReqIntString","FireResist","ColdResist","LightningResist","ChaosResist","FireMaximumHitTaken","ColdMaximumHitTaken","LightningMaximumHitTaken","ChaosMaximumHitTaken","PhysicalMaximumHitTaken","EffectiveMovementSpeedMod","MovementSpeedMod"}
    local function metrics(o)
      local r = {}
      for _, k in ipairs(keys) do if type(o[k])=="number" or type(o[k])=="string" then r[k]=o[k] end end
      return clean(r)
    end
    local current = build.itemsTab.items[slot.selItemId]
    marketResult = {slot=m.slot, currentItem=current and current.name, level=build.characterLevel, baseline=metrics(base), candidates={}}
    for i, rawItem in ipairs(m.items or {}) do
      local ok, c = pcall(function()
        local item = new("Item"):Item(rawItem)
        assert(item.base and item.baseName, "Base do item não reconhecida pelo motor")
        assert(build.itemsTab:IsItemValidForSlot(item,m.slot), "Item incompatível com a posição / conjunto de armas")
        local out = calcFunc({repSlotName=m.slot,repItem=item})
        assert(type(out)=="table", "Sem resultado da substituição")
        local unsupported={}
        for _, list in ipairs({item.explicitModLines or {},item.implicitModLines or {},item.runeModLines or {},item.enchantModLines or {}}) do
          for _, line in ipairs(list) do
            if line.extra or line.unsupported then table.insert(unsupported,line.line) end
          end
        end
        return {index=i,name=item.name or item.baseName,baseName=item.baseName,rarity=item.rarity,
          requirements=clean(item.requirements),corrupted=item.corrupted,mirrored=item.mirrored,
          sockets=item.itemSocketCount,output=metrics(out),unsupported=unsupported}
      end)
      marketResult.candidates[i]=ok and c or {index=i,error=tostring(c):gsub("^.-:%d+: ","")}
    end
    if m.probes then
      marketResult.probes={}
      for i,p in ipairs(m.probes) do
        local ok, c = pcall(function()
          assert(current and current.base, "Posição vazia: selecione pesos sugeridos")
          local item = new("Item"):Item(current:BuildRaw())
          table.insert(item.explicitModLines,{line=p.line,custom=true})
          item:BuildAndParseRaw()
          local out=calcFunc({repSlotName=m.slot,repItem=item})
          return {id=p.id,value=p.value,output=metrics(out)}
        end)
        marketResult.probes[i]=ok and c or {id=p.id,error=tostring(c):gsub("^.-:%d+: ","")}
      end
    end
  end
  -- Optional read-only metadata for the tactical arena; failures never affect
  -- the existing individual calculator or manual arena.
  local function battleMetadata()
    local db=env.player.modDB
    local meta={resonance=not not build.spec.allocNodes[25520],flasks={},manaRecoupDuration=(db:Flag(nil,"4SecondManaRecoup") or db:Flag(nil,"4SecondRecoup")) and 4 or 8}
    for _,slotName in ipairs({"Flask 1","Flask 2"}) do
      local slot=build.itemsTab.slots[slotName]
      local item=slot and build.itemsTab.items[slot.selItemId]
      local fd=item and item.flaskData
      if fd and item.base and item.base.subType=="Mana" then
        local durInc=1+db:Sum("INC",nil,"FlaskDuration")/100
        local rate=(1+db:Sum("INC",nil,"FlaskRecoveryRate")/100)*(1+db:Sum("INC",nil,"FlaskManaRecoveryRate")/100)
        local inc=1+db:Sum("INC",nil,"FlaskManaRecovery")/100
        local effect=1+(db:Sum("INC",nil,"FlaskEffect")+(fd.effectInc or 0))/100
        local low=1
        for _,m in ipairs(item.modList or {}) do
          if m.type=="MORE" and (m.name=="FlaskRecovery" or m.name=="FlaskManaRecovery" or m.name=="FlaskLifeRecoveryLowLife") then
            for _,tag in ipairs(m) do if tag.type=="Condition" and tag.var=="LowMana" then low=low*(1+m.value/100) end end
          end
        end
        -- PoB v0.27 maps the mana-specific conditional flask affix to
        -- FlaskLifeRecoveryLowLife. Resolve the actual rolled mana affix from
        -- its item line instead of silently dropping this recovery bonus.
        for _,line in ipairs(item.explicitModLines or {}) do
          if not line.disabled and line.line:lower():find("more recovery if used while on low mana",1,true) then
            local rolled=itemLib.applyRange(line.line,line.range or main.defaultItemAffixQuality or 1,line.valueScalar,line.corruptedRange)
            local pct=tonumber(rolled:match("([%d%.]+)%%"))
            if pct then low=1+pct/100 end
          end
        end
        meta.flasks[#meta.flasks+1]={name=item.name,slot=slotName,recovery=(fd.manaBase or 0)*inc*effect*durInc,
          duration=(fd.duration or 0)*durInc/math.max(0.01,rate),instant=(fd.instantPerc or 0)/100,
          maxCharges=fd.chargesMax,chargeCost=fd.chargesUsed,lowManaMultiplier=low,
          chargeRegen=tab.mainOutput.ManaFlaskChargeGen or 0}
      elseif fd and item.base and item.base.subType=="Life" and not db:Flag(nil,"LifeFlaskDoesNotApply") then
        local durInc=1+db:Sum("INC",nil,"FlaskDuration")/100
        local rate=(1+db:Sum("INC",nil,"FlaskRecoveryRate")/100)*(1+db:Sum("INC",nil,"FlaskLifeRecoveryRate")/100)
        local inc=(1+db:Sum("INC",nil,"FlaskLifeRecovery")/100)*db:More(nil,"FlaskLifeRecovery")
        local effect=1+(db:Sum("INC",nil,"FlaskEffect")+(fd.effectInc or 0))/100
        local low=1
        for _,line in ipairs(item.explicitModLines or {}) do
          if not line.disabled and line.line:lower():find("more recovery if used while on low life",1,true) then
            local rolled=itemLib.applyRange(line.line,line.range or main.defaultItemAffixQuality or 1,line.valueScalar,line.corruptedRange)
            local pct=tonumber(rolled:match("([%d%.]+)%%"))
            if pct then low=1+pct/100 end
          end
        end
        local instant=(fd.instantPerc or 0)/100
        -- Native item base includes quality/local recovery. Duration modifiers
        -- scale gradual recovery only; instant recovery has no duration.
        local total=(fd.lifeBase or 0)*inc*effect*(instant+(1-instant)*durInc)
        meta.lifeFlask={name=item.name,slot=slotName,recovery=total,
          duration=(fd.duration or 0)*durInc/math.max(0.01,rate),instant=instant/math.max(0.01,instant+(1-instant)*durInc),
          maxCharges=fd.chargesMax,chargeCost=fd.chargesUsed,lowLifeMultiplier=low,chargeRegen=tab.mainOutput.LifeFlaskChargeGen or 0}
      end
    end
    return meta
  end
  local metaOK,battleMeta=pcall(battleMetadata)
  return {
    battleMeta=metaOK and clean(battleMeta) or nil,
    scenario=scenarioResult and clean(scenarioResult),
    configWarnings=configWarnings,
    market=marketResult,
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
if not success then
  -- Return a small, sanitized diagnostic to the adapter, instead of publishing raw
  -- stack traces or XML. Unexpected engine errors are still treated as failure.
  local msg=tostring(result):gsub("^.-:%d+: ","")
  if os.getenv("EXILE_SYNTHETIC_TEST")=="1" then io.stderr:write(tostring(result).."\n") end
  local allowed={"Unknown passive target","Route exceeds available points after refunds","No supported global allocation path","Equipment slot missing","Equipment slot inactive","Unknown item base","Item incompatible with selected slot","Equipment change was rejected","Unknown gem group","Generated skill groups cannot be edited","Unknown gem index","Only normal socketed gems are editable","Unknown native gem ID","Only a support may replace a support","Gem not recognized","Gem level was clamped by PoB","Gem quality was clamped by PoB","Gem replacement was rejected","Main skill changed during simulation","Active skill changed during simulation","Unknown skill group","Unknown stat set","Unknown skill part","Unknown active skill"}
  for _,prefix in ipairs(allowed) do if msg:sub(1,#prefix)==prefix then io.stderr:write("EXILELAB_ERROR:"..prefix.."\n");break end end
  os.exit(1)
end
local encoded = json.encode(result)
assert(encoded, "Could not encode output")
io.write("\nEXILELAB_RESULT\n", encoded, "\n")
