(function(root,factory){
  const api=factory();
  if(typeof module!=="undefined"&&module.exports)module.exports=api;
  if(root)root.ZeldaMapGeometry=api;
})(typeof window!=="undefined"?window:globalThis,function(){
  "use strict";
  function getContainedMapRect(imageWidth,imageHeight,viewportAspect=1.1){
    const iw=Number(imageWidth),ih=Number(imageHeight),va=Number(viewportAspect);
    if(!Number.isFinite(iw)||!Number.isFinite(ih)||!Number.isFinite(va)||iw<=0||ih<=0||va<=0){
      throw new TypeError("Map image and viewport dimensions must be positive finite numbers");
    }
    const imageAspect=iw/ih;
    let widthPct=100,heightPct=100;
    if(imageAspect>va)heightPct=va/imageAspect*100;
    else widthPct=imageAspect/va*100;
    return {
      leftPct:(100-widthPct)/2,
      topPct:(100-heightPct)/2,
      widthPct,
      heightPct
    };
  }
  function mapPointToViewport(x,y,imageWidth,imageHeight,viewportAspect=1.1){
    const px=Number(x),py=Number(y);
    if(!Number.isFinite(px)||!Number.isFinite(py)||px<0||px>100||py<0||py>100)return null;
    const rect=getContainedMapRect(imageWidth,imageHeight,viewportAspect);
    return [
      rect.leftPct+px*rect.widthPct/100,
      rect.topPct+py*rect.heightPct/100
    ];
  }
  function getMapZoomTransform(focusPoint,zoom=1.8){
    const z=Number(zoom);
    if(!Number.isFinite(z)||z<1)throw new TypeError("Map zoom must be a finite number of at least 1");
    const focus=Array.isArray(focusPoint)?focusPoint:[50,50];
    const fx=Math.min(100,Math.max(0,Number(focus[0])||0));
    const fy=Math.min(100,Math.max(0,Number(focus[1])||0));
    // Centre Link when possible, but clamp the pan so the zoomed real map
    // always covers the frame instead of revealing blank edges.
    const clampOffset=value=>Math.min(0,Math.max(100-100*z,value));
    return {
      zoom:z,
      offsetX:clampOffset(50-z*fx),
      offsetY:clampOffset(50-z*fy),
      focus:[fx,fy]
    };
  }
  function applyMapZoom(point,transform){
    if(!Array.isArray(point)||!transform)return null;
    const x=Number(point[0]),y=Number(point[1]),zoom=Number(transform.zoom);
    if(![x,y,zoom,Number(transform.offsetX),Number(transform.offsetY)].every(Number.isFinite))return null;
    return [Number(transform.offsetX)+zoom*x,Number(transform.offsetY)+zoom*y];
  }
  return {getContainedMapRect,mapPointToViewport,getMapZoomTransform,applyMapZoom};
});
