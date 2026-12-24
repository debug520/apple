'use strict';
// Canvas vector renderer adapter. Uses the provider's documented OpenLayers path.
(function(root){
 // Keep the provider's sources, attribution and alternate styles intact.
 async function cityStyle(url){
  if(url!=='https://tiles.openfreemap.org/styles/positron')return url;
  const response=await fetch(url);
  if(!response.ok)throw Error('地图样式暂不可用');
  const style=await response.json();
  const colors={water:'#a6d6e5',park:'#d3e9d6',landcover_wood:'#c1dfca',landuse_residential:'#edece6'};
  for(const layer of style.layers){
   const paint=layer.paint??={};
   if(colors[layer.id])paint['fill-color']=colors[layer.id];
   if(layer.id==='waterway')paint['line-color']='#9acede';
   if(layer.id.startsWith('label_')&&layer.layout?.['text-field']){
    layer.layout['text-field']=['coalesce',['get','name:zh'],['get','name'],['get','name:latin']];
    paint['text-color']='#526966';
   }
  }
  return style;
 }
 class Bounds{constructor(){this.extent=[Infinity,Infinity,-Infinity,-Infinity]}extend(p){this.extent=[Math.min(this.extent[0],p[0]),Math.min(this.extent[1],p[1]),Math.max(this.extent[2],p[0]),Math.max(this.extent[3],p[1])];return this}}
 class CanvasMap{
  constructor(options){if(!root.ol||!root.olms)throw Error('矢量地图组件未载入');this.target=options.container;this.handlers={};this.sources=new Map();this.images=new Map();this.clusters=new Map();this.loaded=true;this.styleVersion=0;this.publicTileHooks=[];this.styleCache=new Map();this.padding={top:0,right:0,bottom:0,left:0};this.view=new ol.View({center:ol.proj.fromLonLat(options.center),zoom:options.zoom||11,rotation:(options.bearing||0)*Math.PI/180,maxZoom:19,minZoom:2,constrainRotation:false});this.base=new ol.layer.Group({zIndex:0});this.map=new ol.Map({target:this.target,maxTilesLoading:4,moveTolerance:root.matchMedia?.('(pointer: coarse)').matches?8:4,pixelRatio:Math.min(root.devicePixelRatio||1,1.5),layers:[this.base],view:this.view,controls:[new ol.control.Attribution({collapsible:false})]});this.map.on('moveend',()=>this.emit('moveend',{}));this.view.on('change:resolution',()=>{const p=this.sources.get('cj-pois');if(p?.cluster)p.cluster.setDistance(this.getZoom()>16?0:48)});this.map.on('singleclick',e=>this.click(e));this.map.on('pointermove',e=>this.hover(e));this.map.on('pointerdrag',()=>this.emit('userpan',{}));this.setStyle(options.style);this.map.updateSize();}
  on(type,layer,fn){if(typeof layer==='function'){fn=layer;layer=''}const key=type+':'+layer;(this.handlers[key]??=[]).push(fn);if(type==='load'&&this.loaded)queueMicrotask(()=>fn({}));return this}
  emit(type,e,layer=''){(this.handlers[type+':'+layer]||[]).forEach(fn=>fn(e))}
  async setStyle(url){const version=++this.styleVersion;this.publicTileHooks.forEach(([src,fn])=>src.un('tileloadend',fn));this.publicTileHooks=[];try{this.base.getLayers().clear();this.emit('baseloading',{});const style=typeof url==='string'&&url.endsWith('/styles/positron')?await cityStyle(url):url;if(version!==this.styleVersion)return;await olms.apply(this.base,style);if(version!==this.styleVersion)return;this.base.getLayers().forEach(l=>l.getSource?.()?.setAttributions('<a href="https://openfreemap.org/" target="_blank">OpenFreeMap</a> · © <a href="https://openmaptiles.org/" target="_blank">OpenMapTiles</a> · © <a href="https://www.openstreetmap.org/copyright" target="_blank">OpenStreetMap contributors</a>'));this.watchPublicTiles();this.emit('style.load',{});this.emit('baseready',{});}catch(error){if(version===this.styleVersion)this.emit('error',{error});}}
  watchPublicTiles(){const seen=new Set(),walk=group=>group.getLayers().forEach(l=>{if(l.getLayers){walk(l);return}const src=l.getSource?.();if(!src||seen.has(src)||typeof src.getTileGrid!=='function')return;seen.add(src);const fn=e=>{if(this.getZoom()<13)return;const points=(e.tile.getFeatures?.()||[]).filter(f=>(f.getType?.()||f.getGeometry?.().getType())==='Point'&&f.getProperties().layer==='poi').slice(0,500).map(f=>{const coords=f.getFlatCoordinates?.()||f.getGeometry().getCoordinates();return {properties:f.getProperties(),position:ol.proj.toLonLat(coords.slice(0,2))}});if(points.length)this.emit('publicpois',{points});};src.on('tileloadend',fn);this.publicTileHooks.push([src,fn]);});walk(this.base);}
  hasImage(id){return this.images.has(id)}
  addImage(id,image){const c=document.createElement('canvas');c.width=image.width;c.height=image.height;c.getContext('2d').putImageData(image,0,0);this.images.set(id,c.toDataURL());}
  addSource(id,options){const source=new ol.source.Vector({features:new ol.format.GeoJSON().readFeatures(options.data,{featureProjection:'EPSG:3857'})}),entry={source,cluster:null,layer:null};if(id==='cj-pois'){entry.cluster=new ol.source.Cluster({distance:48,source});entry.layer=new ol.layer.Vector({source:entry.cluster,zIndex:100,declutter:true,style:f=>this.pointStyle(f)});}else if(id==='cj-active'){entry.layer=new ol.layer.Vector({source,zIndex:115,style:f=>[new ol.style.Style({image:new ol.style.Circle({radius:25,fill:new ol.style.Fill({color:'rgba(188,105,72,.22)'}),stroke:new ol.style.Stroke({color:'#bc6948',width:2})})}),this.singleStyle(f,true)]});}else{entry.layer=new ol.layer.Vector({source,zIndex:90,style:new ol.style.Style({stroke:new ol.style.Stroke({color:id==='cj-trip'?'#284b62':'#c87650',width:id==='cj-trip'?3:5,lineDash:id==='cj-trip'?[7,7]:undefined})})});}this.sources.set(id,entry);this.map.addLayer(entry.layer);}
  addLayer(){}
  getSource(id){const entry=this.sources.get(id);if(!entry)return null;return {setData:data=>{const signature=JSON.stringify(data);if(signature===entry.signature)return;entry.signature=signature;this.clusters.clear();entry.source.clear();entry.source.addFeatures(new ol.format.GeoJSON().readFeatures(data,{featureProjection:'EPSG:3857'}))},getClusterExpansionZoom:async()=>Math.min(19,this.getZoom()+2),getClusterLeaves:async(clusterId,limit=100,offset=0)=>(this.clusters.get(String(clusterId))||[]).slice(offset,offset+limit).map(f=>({properties:f.getProperties()}))};}
  singleStyle(f,selected=false){const cat=f.get('category'),src=this.images.get(cat),key=cat+'|'+f.get('name')+'|'+selected+'|'+(this.getZoom()>10);if(this.styleCache.has(key))return this.styleCache.get(key);const style=new ol.style.Style({image:src?new ol.style.Icon({src,scale:.52,anchor:[.5,.5]}):new ol.style.Circle({radius:14,fill:new ol.style.Fill({color:f.get('color')||'#578c77'}),stroke:new ol.style.Stroke({color:'#fff',width:3})}),text:this.getZoom()>10||selected?new ol.style.Text({text:f.get('name'),font:'600 13px system-ui,sans-serif',offsetY:27,fill:new ol.style.Fill({color:'#263e50'}),stroke:new ol.style.Stroke({color:'#ffffff',width:4})}):undefined});if(this.styleCache.size>1024)this.styleCache.clear();this.styleCache.set(key,style);return style;}
  pointStyle(f){const group=f.get('features')||[f];if(group.length===1)return this.singleStyle(group[0]);const count=group.length,id=group.map(x=>x.get('id')).join('|');this.clusters.set(id,group);return new ol.style.Style({image:new ol.style.Circle({radius:count>30?24:count>10?21:18,fill:new ol.style.Fill({color:'#086758'}),stroke:new ol.style.Stroke({color:'#fff',width:3})}),text:new ol.style.Text({text:String(count),font:'600 12px system-ui,sans-serif',fill:new ol.style.Fill({color:'#fff'})})});}
  click(e){const hit=this.map.forEachFeatureAtPixel(e.pixel,(feature,layer)=>{if(layer===this.sources.get('cj-pois')?.layer||layer===this.sources.get('cj-active')?.layer)return feature},{hitTolerance:8});if(!hit)return;const group=hit.get('features')||[hit],pos=ol.proj.toLonLat(hit.getGeometry().getCoordinates());if(group.length>1){const id=group.map(x=>x.get('id')).join('|');this.clusters.set(id,group);this.emit('click',{features:[{geometry:{coordinates:pos},properties:{cluster_id:id,point_count:group.length}}]},'cj-clusters');}else this.emit('click',{features:[{geometry:{coordinates:pos},properties:{id:group[0].get('id')}}]},'cj-points');}
  hover(e){const hit=this.map.hasFeatureAtPixel(e.pixel,{layerFilter:l=>l===this.sources.get('cj-pois')?.layer,hitTolerance:5});this.target.style.cursor=hit?'pointer':'';}
  addControl(){}
  getCanvas(){return this.target}
  getCenter(){const a=ol.proj.toLonLat(this.view.getCenter());return {toArray:()=>a,lng:a[0],lat:a[1]}}
  getZoom(){return this.view.getZoom()}
  getBearing(){return this.view.getRotation()*180/Math.PI}
  getBounds(){const extent=ol.proj.transformExtent(this.view.calculateExtent(this.map.getSize()),'EPSG:3857','EPSG:4326');return {contains:p=>p[0]>=extent[0]&&p[0]<=extent[2]&&p[1]>=extent[1]&&p[1]<=extent[3]}}
  easeTo(opts){if(opts.padding){this.padding=opts.padding;this.view.padding=[opts.padding.top||0,opts.padding.right||0,opts.padding.bottom||0,opts.padding.left||0]}this.view.cancelAnimations();const target={duration:opts.duration??350};if(opts.center)target.center=ol.proj.fromLonLat(opts.center);if(opts.zoom!=null)target.zoom=opts.zoom;if(opts.bearing!=null)target.rotation=opts.bearing*Math.PI/180;if(opts.duration===0){if(target.center)this.view.setCenter(target.center);if(target.zoom!=null)this.view.setZoom(target.zoom);if(target.rotation!=null)this.view.setRotation(target.rotation);return}this.view.animate(target)}
  flyTo(opts){this.easeTo(opts)}
  rotateTo(bearing,opts={}){this.easeTo({bearing,duration:opts.duration||350})}
  zoomIn(){this.easeTo({zoom:this.getZoom()+1})}
  zoomOut(){this.easeTo({zoom:this.getZoom()-1})}
  resize(){this.map.updateSize()}
  fitBounds(bounds,opts={}){this.view.padding=[0,0,0,0];const extent=ol.proj.transformExtent(bounds.extent,'EPSG:4326','EPSG:3857'),p=opts.padding||{};this.view.fit(extent,{padding:[p.top||0,p.right||0,p.bottom||0,p.left||0],duration:opts.duration||400,maxZoom:opts.maxZoom||17})}
  remove(){this.styleVersion++;this.publicTileHooks.forEach(([src,fn])=>src.un('tileloadend',fn));this.map.setTarget(undefined);this.map.dispose()}
 }
 root.ChengjiMap={Map:CanvasMap,LngLatBounds:Bounds,AttributionControl:class{}};
})(window);
