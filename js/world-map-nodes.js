(function(){
 "use strict";
 fetch("./data/world_map_nodes_v1.json").then(response=>{if(!response.ok)throw new Error("world map nodes");return response.json();}).then(data=>{
  const byName=new Map((data.nodes||[]).map(node=>[node.name,node]));
  window.ZeldaWorldMapNodes={
   status:data.status,
   getPoint(name){const node=byName.get(String(name||""));return Array.isArray(node?.existing_map_point)?node.existing_map_point:null;},
   getNode(name){const node=(data?.nodes||[]).find(item=>item.name===String(name||"")&&item.world===activeWorld());return node?JSON.parse(JSON.stringify(node)):null;},
   list(){return JSON.parse(JSON.stringify(data.nodes||[]));}
  };
  window.ZeldaTraveler?.refreshWorldMap?.();
 }).catch(error=>console.warn("Zelda map node data unavailable; using legacy map points",error));
})();