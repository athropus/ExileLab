-- Generate the public tree catalogue from the same pinned native PoB version.
-- No player data is used: initialize a synthetic blank build.
local destination=assert(arg[1]); arg[1]=nil
local originalDofile=dofile
function dofile(path)
  local f=assert(io.open(path,"rb")); local source=f:read("*a"); f:close()
  if source:sub(1,2)=="#@" then return assert(loadstring((source:gsub("^#@[^\n]*\n","")),"@"..path))() end
  return originalDofile(path)
end
dofile("HeadlessWrapper.lua")
assert(build and newBuild, __mainObject__.promptMsg or "Headless bootstrap failed")
newBuild()
local tree=assert(build.spec.tree)
local function s(v)
  return '"'..tostring(v or ""):gsub('[%z\1-\31\\"]',function(c)
    if c=='"' or c=='\\' then return '\\'..c end
    return string.format('\\u%04x', string.byte(c))
  end)..'"'
end
local function strings(values)
  local parts={}
  for _,v in ipairs(values or {}) do parts[#parts+1]=s(v) end
  return '['..table.concat(parts,',')..']'
end
local nodes,real={},{}
for _,n in pairs(tree.nodes) do
  if type(n.id)=="number" and type(n.x)=="number" and type(n.y)=="number" and n.type~="OnlyImage" and n.group and not n.isProxy then
    real[n.id]=n
  end
end
for id,n in pairs(real) do
  local links,seen={},{}
  for _,other in ipairs(n.linkedId or {}) do
    if real[other] and not seen[other] then links[#links+1]=other;seen[other]=true end
  end
  table.sort(links)
  nodes[#nodes+1]={id=id,json=string.format('{"id":%d,"name":%s,"kind":%s,"asc":%s,"x":%.3f,"y":%.3f,"stats":%s,"links":[%s]}',
    id,s(n.dn or n.name),s(n.type),s(n.ascendancyName),n.x,n.y,strings(n.sd or n.stats),table.concat(links,','))}
end
assert(#nodes>1000,"Incomplete tree catalogue")
for _,id in ipairs({41372,6715,116,29408,31888,3215,59538,47976,14446,61403,56349}) do assert(real[id],"Missing planned node "..id) end
table.sort(nodes,function(a,b)return a.id<b.id end)
local f=assert(io.open(destination,"wb"))
f:write('{"version":"1_0","commit":"fe64d19f40608af7595d4a737441c7651aa33e2f","nodes":[')
for i,n in ipairs(nodes) do f:write(i==1 and "" or ",",n.json) end
f:write(']}\n'); f:close()
print("ExileLab tree exported: "..#nodes.." nodes")

-- Minimal classification metadata, derived from the same version as the
-- evaluator. No images, player snapshots or full item definitions.
local catalogue = {commit="fe64d19f40608af7595d4a737441c7651aa33e2f",bases={},gems={}}
for _,base in pairs(build.data.itemBases) do
  if base.name then
    local kind=base.subType=="Warstaff" and "Warstaff" or base.type
    local old=catalogue.bases[base.name]
    catalogue.bases[base.name]=(old~=nil and old~=kind) and "ambiguous" or kind
  end
end
for id,gem in pairs(build.data.gems) do
  local tags={}
  for tag,v in pairs(gem.tags or {}) do if v==true then tags[#tags+1]=tag end end
  table.sort(tags)
  local sets={}
  for i,set in ipairs(gem.grantedEffect and gem.grantedEffect.statSets or {}) do
    sets[i]=set.label or tostring(i)
  end
  catalogue.gems[id]={tags=table.concat(tags," "),weapon=gem.weaponRequirements,sets=#sets>1 and sets or nil}
end
local path=assert(destination:match("^(.*[/\\])")).."market-catalog.json"
local outf=assert(io.open(path,"wb"))
outf:write(require("dkjson").encode(catalogue));outf:close()
