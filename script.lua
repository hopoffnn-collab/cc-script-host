local function d(s)
  local b="ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/"
  local t={}
  for i=1,#s do t[s:sub(i,i)]=i-1 end
  s=s:gsub("[^"..b.."=]","")
  return (s:gsub(".", function(x)
    if x=="=" then return "" end
    local r,f="",t[x]
    for i=6,1,-1 do r=r..(f%2^i-f%2^(i-1)>0 and "1" or "0") end
    return r
  end):gsub("%d%d%d%d%d%d%d%d", function(x)
    if #x~=8 then return "" end
    local c=0
    for i=1,8 do c=c+(x:sub(i,i)=="1" and 2^(8-i) or 0) end
    return string.char(c)
  end))
end
loadstring(d("PLACEHOLDER"))()
