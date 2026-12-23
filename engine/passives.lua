-- ExileLab 0.8: use PoB's real passive spec for allocations and recalculation.
-- Each HTTP request starts from the original supplied XML. No player data is written.
local M = {}
local attributes = {Str="Strength",Dex="Dexterity",Int="Intelligence"}
local fields = {
  "TotalDPS","CombinedDPS","FullDPS","AverageDamage","AverageBurstDamage","AverageBurstHits","Speed","HitChance","CritChance","PreEffectiveCritChance","CritMultiplier",
  "FreezeBuildupAvg","ElectrocuteBuildupAvg","ShockChance","CurrentShock",
  "Life","LifeRegenRecovery","EnergyShield","EnergyShieldRecharge","EnergyShieldRechargeDelay","EnergyShieldRegenRecovery","TotalEHP","Evasion","EvadeChance","Armour",
  "FireResist","ColdResist","LightningResist","ChaosResist","FireMaximumHitTaken","ColdMaximumHitTaken","LightningMaximumHitTaken","ChaosMaximumHitTaken","PhysicalMaximumHitTaken",
  "Mana","ManaUnreserved","ManaCost","ManaPerSecondCost","ManaRegenRecovery","ManaLeechRateTotal","ManaOnHit","ManaOnHitRate","ManaOnKill","Spirit","SpiritUnreserved",
  "Str","Dex","Int","ReqStr","ReqDex","ReqInt","PowerChargesMax","FrenzyChargesMax","EnduranceChargesMax","PowerCharges","FrenzyCharges","EnduranceCharges",
}
local function metrics(o)
  local r = {}
  for _, k in ipairs(fields) do
    local v=o[k]
    if type(v)=="number" and v==v and v~=math.huge and v~=-math.huge then r[k]=v
    elseif k=="ReqStr" or k=="ReqDex" or k=="ReqInt" then r[k]=0 end
  end
  return r
end
local function regular(n)
  return n and not n.ascendancyName and not n.isOnlyWeaponSet and not n.isFreeAllocate
    and not n.isMultipleChoice and not n.isMultipleChoiceOption and not n.isMultipleChoiceVariant
    and not n.variantRequirement and not n.unlockConstraint
    and (n.type=="Normal" or n.type=="Notable" or n.type=="Keystone" or n.type=="Socket" or n.isAttribute)
end
local function describe(n)
  local stats={}
  for _, v in ipairs(n.sd or {}) do if type(v)=="string" then stats[#stats+1]=v end end
  return {id=n.id,name=n.dn or n.name or tostring(n.id),type=n.type,stats=stats,attribute=n.isAttribute and true or false}
end
local function ids(map)
  local result={}
  for id in pairs(map) do result[#result+1]=id end
  table.sort(result)
  return result
end
local function route(spec,n,actual)
  if not regular(n) or n.alloc then return nil end
  -- Existing PoB path cache supplies catalogue candidates. Recompute and validate
  -- with the native allocation path for every actual test.
  local path
  if actual then path=spec:GetAllocationPath(n,0) else path=n.path end
  if not path or #path==0 then return nil end
  local seen, added={},{}
  for _, p in ipairs(path) do
    if not p.alloc then
      if not regular(p) or seen[p.id] then return nil end
      seen[p.id]=true; added[#added+1]=describe(p)
    elseif (p.allocMode or 0)~=0 then return nil end
  end
  if not seen[n.id] then return nil end
  if path.root and ((path.root.allocMode or 0)~=0 or path.root.ascendancyName) then return nil end
  -- Native path arrays run from target back to the allocated root.
  if #added>1 and added[1].id==n.id then
    local reversed={};for i=#added,1,-1 do reversed[#reversed+1]=added[i] end;added=reversed
  end
  return added,path
end
local function isLeaf(n)
  return regular(n) and n.alloc and (n.allocMode or 0)==0 and not n.containJewelSocket
    and n.type~="Socket" and n.type~="Keystone"
    and n.depends and #n.depends==1 and n.depends[1]==n
end
local function mustAttr(spec,n,name)
  assert(n and n.isAttribute and n.alloc and (n.allocMode or 0)==0,"Attribute node must already be allocated in the global tree")
  assert(spec:IsUnlockedAttributeForNodeId(n.id,name),"Attribute choice not unlocked")
  local index=spec:GetAttributeIndexForNodeId(n.id,name)
  assert(index and index>0,"Attribute choice unavailable")
  spec:SwitchAttributeNode(n.id,index)
  assert(spec.hashOverrides[n.id],"Attribute switch was not accepted")
end
local function pointSummary(spec)
  local used,asc,secondary,sockets,w1,w2,w3=spec:CountAllocNodes()
  return {used=used,ascendancy=asc,secondary=secondary,sockets=sockets,weaponSets={w1,w2,w3},treeVersion=spec.treeVersion}
end
function M.run(req, build)
  local spec=assert(build.spec,"Passive tree unavailable")
  local tab=build.calcsTab
  spec.allocMode=0
  local baseline=metrics(tab.mainOutput)
  local before=pointSummary(spec)
  local result={mode=req.mode,baseline=baseline,points=before,characterLevel=build.characterLevel,limits={
    "Only the active weapon set and selected skill/scenario are calculated.",
    "Routes are native PoB path candidates, not an exhaustive search of all alternate paths.",
    "Special ascendancy, conditional/variant, mastery and weapon-set-only nodes are excluded from edits.",
    "No changes are made to the original build or player account."
  }}
  if req.mode=="catalog" then
    local candidates,attrs,refunds={}, {}, {}
    local query=(req.query or ""):lower()
    local eligible=0
    for _, n in pairs(spec.nodes) do
      if n.alloc then
        if n.isAttribute and (n.allocMode or 0)==0 and regular(n) then
          local a=describe(n)
          a.options=spec:GetUnlockedAttributeListForNodeId(n.id)
          a.optionDetails={}
          for _, option in ipairs(spec.tree.nodes[n.id].options or {}) do
            for _, unlocked in ipairs(a.options) do
              if option.dn==unlocked then a.optionDetails[#a.optionDetails+1]={name=unlocked,stats=option.sd or {}} end
            end
          end
          if #a.options>1 then attrs[#attrs+1]=a end
        end
        if isLeaf(n) then refunds[#refunds+1]=describe(n) end
      elseif regular(n) then
        local name=(n.dn or n.name or ""):lower()
        local match=query=="" or name:find(query,1,true)~=nil
        if not match and query~="" then
          for _, s in ipairs(n.sd or {}) do if type(s)=="string" and s:lower():find(query,1,true) then match=true;break end end
        end
        if match and (query~="" or n.type=="Keystone" or (n.pathDist or 1000)<=req.budget) then
          local added=route(spec,n,false)
          if added and (#added<=req.budget or n.type=="Keystone" or query~="") then
            eligible=eligible+1
            local entry=describe(n);entry.cost=#added;entry.route=added;entry.inBudget=#added<=req.budget
            candidates[#candidates+1]=entry
          end
        end
      end
    end
    table.sort(candidates,function(a,b) if a.cost==b.cost then if a.name==b.name then return a.id<b.id end return a.name<b.name end return a.cost<b.cost end)
    table.sort(attrs,function(a,b)return a.id<b.id end)
    table.sort(refunds,function(a,b)return a.id<b.id end)
    -- Preserve distant keystone discovery, even if many nearer nodes exist.
    local chosen,seen={},{}
    for _,v in ipairs(candidates) do if v.type=="Keystone" and #chosen<650 then chosen[#chosen+1]=v;seen[v.id]=true end end
    for _,v in ipairs(candidates) do if not seen[v.id] and #chosen<650 then chosen[#chosen+1]=v end end
    table.sort(chosen,function(a,b) if a.cost==b.cost then return a.id<b.id end return a.cost<b.cost end)
    result.candidates=chosen;result.eligible=eligible;result.truncated=#chosen<eligible
    result.attributes=attrs;result.refundable=refunds
    return result
  end
  assert(req.mode=="evaluate","Unknown passive mode")
  local original={}
  for id,n in pairs(spec.allocNodes) do original[id]=describe(n) end
  local refunded, swaps, routePreview={}, {}, {}
  for _,id in ipairs(req.refunds or {}) do
    local node=spec.nodes[id]
    if req.experimental then
      assert(node and original[id],"Refund target is not originally allocated: "..id)
      if node.alloc then
        assert(regular(node) and (node.allocMode or 0)==0,"Unsupported experimental refund: "..id)
        for _,dep in ipairs(node.depends or {}) do
          assert(regular(dep) and (dep.allocMode or 0)==0 and not dep.containJewelSocket,"Refund disconnects a protected node: "..dep.id)
          refunded[#refunded+1]=describe(dep)
        end
        spec:DeallocNode(node)
      end
    else
      assert(isLeaf(node),"Refund would affect other nodes or is not supported: "..id)
      refunded[#refunded+1]=describe(node)
      spec:DeallocNode(node)
    end
  end
  for _,target in ipairs(req.targets or (req.target and {req.target} or {})) do
    local node=spec.nodes[target]
    assert(node,"Unknown passive target")
    if not node.alloc then
    local requestedRoute, path=route(spec,node,true)
    assert(requestedRoute,"No supported global allocation path to selected node")
    assert(#routePreview+#requestedRoute<=req.budget+#refunded,"Route exceeds available points after refunds")
    if req.routeAttribute then
      -- Native allocation uses its attributeIndex for each new attribute node.
      -- Indices are resolved separately after allocation to respect each node's options.
      local first
      for _, p in ipairs(requestedRoute) do
        if p.attribute then first=spec:GetAttributeIndexForNodeId(p.id,req.routeAttribute);break end
      end
      if first and first>0 then spec.attributeIndex=first end
    end
    spec:AllocNode(node,path)
    assert(spec.allocNodes[target],"PoB could not allocate the target")
    if req.routeAttribute then
      for _, p in ipairs(requestedRoute) do if p.attribute then mustAttr(spec,spec.nodes[p.id],req.routeAttribute) end end
      spec:BuildAllDependsAndPaths()
    end
    for _,p in ipairs(requestedRoute) do routePreview[#routePreview+1]=p end
    spec:BuildAllDependsAndPaths()
    end
  end
  for _,s in ipairs(req.swaps or {}) do
    local node=spec.nodes[s.id]
    assert(req.experimental or original[s.id],"Only previously allocated attribute nodes may be changed")
    local old=describe(node)
    mustAttr(spec,node,s.attribute)
    spec:BuildAllDependsAndPaths()
    local changed=describe(spec.nodes[s.id])
    assert(changed.name==s.attribute or table.concat(changed.stats," "):lower():find(s.attribute:lower(),1,true),"Attribute switch could not be verified")
    swaps[#swaps+1]={id=s.id,before=old,after=changed}
  end
  spec:BuildAllDependsAndPaths()
  local after=pointSummary(spec)
  local removed,added={},{}
  local allowed={}
  for _,r in ipairs(refunded) do allowed[r.id]=true end
  local expected={}
  for _,r in ipairs(routePreview) do expected[r.id]=true end
  for id, n in pairs(original) do if not spec.allocNodes[id] then
    assert(allowed[id],"An unintended node was disconnected")
    removed[#removed+1]=n
  end end
  for id,n in pairs(spec.allocNodes) do if not original[id] then
    assert(expected[id],"An unexpected node was allocated")
    added[#added+1]=describe(n)
  end end
  assert(after.used-before.used<=req.budget and after.ascendancy==before.ascendancy and after.secondary==before.secondary,"Point budget or ascendancy changed unexpectedly")
  for i=1,3 do assert(after.weaponSets[i]==before.weaponSets[i],"Weapon set allocation changed unexpectedly") end
  wipeGlobalCache();build.configTab:BuildModList();tab:BuildOutput()
  result.after=metrics(tab.mainOutput)
  result.afterPoints=after
  result.netPoints=after.used-before.used
  result.added=added;result.removed=removed;result.swaps=swaps
  result.route={}
  for _,p in ipairs(routePreview) do result.route[#result.route+1]=describe(spec.nodes[p.id]) end
  result.targets=req.targets
  result.target=req.target and describe(spec.nodes[req.target]) or nil
  result.allocations=ids(spec.allocNodes)
  result.experimental=req.experimental or false
  return result
end
return M
