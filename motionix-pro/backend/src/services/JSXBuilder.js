class JSXBuilder {
  buildComp(compParams, scenes) {
    const p = compParams || {}
    const v = { c: 'comp', tc: 0, kc: 0 }
    const lines = []

    lines.push('try {')
    lines.push('var ' + v.c + ' = app.project.items.addComp("' + this._e(p.name || 'Motionix Comp') + '",' + (p.width || 1920) + ',' + (p.height || 1080) + ',1,' + (p.duration || 10) + ',' + (p.frameRate || 30) + ');')
    if (p.bgColor) lines.push(v.c + '.bgColor = [' + p.bgColor.join(',') + '];')
    lines.push('var _r = {};')
    lines.push('_r.compId = ' + v.c + '.id;')

    if (scenes && scenes.length > 0) {
      for (let si = 0; si < scenes.length; si++) {
        const scene = scenes[si]
        const sName = scene.name || 'Scene ' + (si + 1)
        const fl = 'fl_' + si
        lines.push('try { var ' + fl + ' = app.project.items.addFolder("' + this._e(sName) + '"); } catch(_e){}')

        if (scene.layers && scene.layers.length > 0) {
          for (let li = 0; li < scene.layers.length; li++) {
            const layer = scene.layers[li]
            const lv = 'l_' + si + '_' + li
            const td = 'td_' + si + '_' + li

            switch (layer.type) {
              case 'text':
                lines.push('try { var ' + lv + ' = ' + v.c + '.layers.addText("' + this._e(layer.name || 'Text') + '");')
                lines.push('var ' + td + ' = ' + lv + '.property("Source Text").value;')
                if (layer.text !== undefined && layer.text !== '') lines.push(td + '.text = "' + this._e(String(layer.text)) + '";')
                if (layer.fontSize) lines.push(td + '.fontSize = ' + layer.fontSize + ';')
                if (layer.fontFamily) lines.push(td + '.fontFamily = "' + this._e(layer.fontFamily) + '";')
                if (layer.fillColor) lines.push(td + '.fillColor = [' + layer.fillColor.join(',') + '];')
                if (layer.justification) lines.push(td + '.justification = ' + layer.justification + ';')
                lines.push(lv + '.property("Source Text").setValue(' + td + ');')
                if (layer.tracking !== undefined) lines.push(lv + '.property("ADBE Text Properties").property("ADBE Text Tracking Amount").setValue(' + layer.tracking + ');')
                lines.push('} catch(_e){}')
                break
              case 'solid':
                const col = layer.color || [0.05, 0.05, 0.1]
                lines.push('try { var ' + lv + ' = ' + v.c + '.layers.addSolid([' + col.join(',') + '],"' + this._e(layer.name || 'Solid') + '",' + (p.width || 1920) + ',' + (p.height || 1080) + ',1);')
                lines.push(lv + '.threeLayer = false;')
                lines.push('} catch(_e){}')
                break
              case 'null':
                lines.push('try { var ' + lv + ' = ' + v.c + '.layers.addNull(); ' + lv + '.name = "' + this._e(layer.name || 'Null') + '"; } catch(_e){}')
                break
              default:
                lines.push('try { var ' + lv + ' = ' + v.c + '.layers.addShape(); ' + lv + '.name = "' + this._e(layer.name || 'Shape') + '"; } catch(_e){}')
            }

            if (layer.position) lines.push('try { ' + lv + '.property("Transform").property("Position").setValue([' + layer.position.join(',') + ']); } catch(_e){}')
            if (layer.scale) lines.push('try { ' + lv + '.property("Transform").property("Scale").setValue([' + layer.scale.join(',') + ']); } catch(_e){}')
            if (layer.anchorPoint) lines.push('try { ' + lv + '.property("Transform").property("Anchor Point").setValue([' + layer.anchorPoint.join(',') + ']); } catch(_e){}')
            if (layer.opacity !== undefined) lines.push('try { ' + lv + '.property("Transform").property("Opacity").setValue(' + layer.opacity + '); } catch(_e){}')
            if (layer.rotation !== undefined) lines.push('try { ' + lv + '.property("Transform").property("Rotation").setValue(' + layer.rotation + '); } catch(_e){}')

            if (fl) lines.push('try { ' + lv + '.moveAfter(' + fl + '.items[' + fl + '.items.length]); } catch(_e){}')

            v.tc++
          }
        }
      }

      for (let si = 0; si < scenes.length; si++) {
        const scene = scenes[si]
        if (scene.keyframes && scene.keyframes.length > 0) {
          for (let kgi = 0; kgi < scene.keyframes.length; kgi++) {
            const kfGroup = scene.keyframes[kgi]
            const li = kfGroup.layerIndex - 1
            if (li < 0 || li >= (scene.layers || []).length) continue
            const lv = 'l_' + si + '_' + li
            const propPath = this._pp(kfGroup.property)
            if (!propPath) continue

            for (let ki = 0; ki < kfGroup.keyframes.length; ki++) {
              const kf = kfGroup.keyframes[ki]
              const vs = Array.isArray(kf.value) ? '[' + kf.value.join(',') + ']' : String(kf.value)
              lines.push('try { ' + lv + '.property("' + propPath + '").setValueAtTime(' + kf.time + ',' + vs + '); } catch(_e){}')
              v.kc++

              if (kf.easing) {
                const ki2 = ki + 1
                const eIn = kf.easing.inInfluence !== undefined ? kf.easing.inInfluence : 33.3
                const eSp = kf.easing.inSpeed !== undefined ? kf.easing.inSpeed : 33.3
                const eOIn = kf.easing.outInfluence !== undefined ? kf.easing.outInfluence : 33.3
                const eOSp = kf.easing.outSpeed !== undefined ? kf.easing.outSpeed : 33.3
                const eiVar = 'ei_' + si + '_' + li + '_' + ki
                const eoVar = 'eo_' + si + '_' + li + '_' + ki
                lines.push('try { var ' + eiVar + ' = new KeyframeEase(' + eIn + ',' + eSp + '); } catch(_e){}')
                lines.push('try { var ' + eoVar + ' = new KeyframeEase(' + eOIn + ',' + eOSp + '); } catch(_e){}')
                lines.push('try { ' + lv + '.property("' + propPath + '").setTemporalEaseAtKey(' + ki2 + ',[' + eiVar + '],[' + eoVar + ']); } catch(_e){}')
              }
            }
          }
        }
      }
    }

    lines.push('_r.layerCount = ' + v.tc + ';')
    lines.push('_r.keyframeCount = ' + v.kc + ';')
    lines.push('_r.compName = ' + v.c + '.name;')
    lines.push('_r.compDuration = ' + v.c + '.duration;')
    lines.push('_r.compWidth = ' + v.c + '.width;')
    lines.push('_r.compHeight = ' + v.c + '.height;')
    lines.push('_r.compFrameRate = ' + v.c + '.frameRate;')
    lines.push('JSON.stringify(_r);')
    lines.push('} catch (_e) { JSON.stringify({ error: _e.toString(), success: false }); }')

    return lines.join('\n')
  }

  _e(str) {
    if (typeof str !== 'string') return ''
    return str.replace(/\\/g, '\\\\').replace(/"/g, '\\"').replace(/\n/g, '\\n').replace(/\r/g, '\\r').replace(/\t/g, '\\t')
  }

  _pp(property) {
    const m = {
      opacity: 'Transform.Opacity',
      position: 'Transform.Position',
      scale: 'Transform.Scale',
      rotation: 'Transform.Rotation',
      'anchor point': 'Transform.Anchor Point',
      anchorpoint: 'Transform.Anchor Point',
      'anchor-point': 'Transform.Anchor Point'
    }
    return m[String(property).toLowerCase()] || property
  }

  buildSnapshotScript(compName, snapshotId, outputPath) {
    const escapedPath = outputPath.replace(/\\/g, '\\\\').replace(/"/g, '\\"')
    return [
      'try {',
      '  var comp = app.project.activeItem;',
      '  if (!comp || !(comp instanceof CompItem)) {',
      `    for (var i = 1; i <= app.project.items.length; i++) {`,
      `      var item = app.project.items[i];`,
      `      if (item instanceof CompItem && item.name === "${this._e(compName)}") { comp = item; break; }`,
      `    }`,
      '  }',
      '  if (!comp || !(comp instanceof CompItem)) {',
      '    JSON.stringify({ success: false, error: "Composition not found: ' + this._e(compName) + '" });',
      '  } else {',
      '    function _saveFrame() {',
      '      try {',
      '        var file = new File("' + escapedPath + '");',
      '        var frame = null;',
      '        try { frame = comp.openFrame(0); } catch(e){}',
      '        if (frame) {',
      '          frame.saveTo(file);',
      '          frame.close();',
      '          return true;',
      '        }',
      '        return false;',
      '      } catch(e) { return false; }',
      '    }',
      '    function _renderQueueFallback() {',
      '      try {',
      '        var file = new File("' + escapedPath + '");',
      '        var rqItem = app.project.renderQueue.items.add(comp);',
      '        if (rqItem) {',
      '          rqItem.render = false;',
      '          rqItem.timeSpanStart = 0;',
      '          rqItem.timeSpanDuration = 0.0417;',
      '          var om = rqItem.outputModule(1);',
      '          if (om) {',
      '            om.file = file;',
      '            var templates = om.templates;',
      '            try { om.applyTemplate("PNG Sequence"); } catch(e){}',
      '          }',
      '          app.project.renderQueue.render();',
      '          try { rqItem.remove(); } catch(e){}',
      '          return true;',
      '        }',
      '        return false;',
      '      } catch(e) { return false; }',
      '    }',
      '    var saved = _saveFrame();',
      '    if (!saved) { saved = _renderQueueFallback(); }',
      '    if (saved) {',
      '      JSON.stringify({ success: true, path: "' + escapedPath + '", compName: comp.name, compWidth: comp.width, compHeight: comp.height, compDuration: comp.duration, layerCount: comp.numLayers, frameRate: comp.frameRate });',
      '    } else {',
      '      JSON.stringify({ success: false, error: "Could not capture snapshot (openFrame and renderQueue both failed)" });',
      '    }',
      '  }',
      '} catch (e) {',
      '  JSON.stringify({ success: false, error: e.toString() });',
      '}'
    ].join('\n')
  }

  buildHierarchyScript(compName) {
    return [
      'try {',
      '  var comp = app.project.activeItem;',
      '  if (!comp || !(comp instanceof CompItem)) {',
      `    for (var i = 1; i <= app.project.items.length; i++) {`,
      `      var item = app.project.items[i];`,
      `      if (item instanceof CompItem && item.name === "${this._e(compName)}") { comp = item; break; }`,
      `    }`,
      '  }',
      '  if (!comp || !(comp instanceof CompItem)) {',
      '    JSON.stringify({ success: false, error: "Composition not found" });',
      '  } else {',
      '    var result = {',
      '      compName: comp.name,',
      '      compWidth: comp.width,',
      '      compHeight: comp.height,',
      '      compDuration: comp.duration,',
      '      compFrameRate: comp.frameRate,',
      '      layerCount: comp.numLayers,',
      '      layers: [],',
      '      folders: []',
      '    };',
      '    for (var i = 1; i <= comp.numLayers; i++) {',
      '      try {',
      '        var layer = comp.layer(i);',
      '        var info = { index: i, name: layer.name, enabled: layer.enabled, locked: layer.locked, inPoint: layer.inPoint, outPoint: layer.outPoint, opacity: layer.opacity, properties: [] };',
      '        var transform = layer.property("ADBE Transform Group");',
      '        if (transform) {',
      '          for (var pi = 1; pi <= transform.numProperties; pi++) {',
      '            var prop = transform.property(pi);',
      '            if (prop && prop.numKeys > 0) {',
      '              var kfs = [];',
      '              for (var ki = 1; ki <= prop.numKeys; ki++) { kfs.push({ index: ki, time: prop.keyTime(ki) }); }',
      '              info.properties.push({ name: prop.name, keyframeCount: prop.numKeys, keyframes: kfs });',
      '            }',
      '          }',
      '        }',
      '        result.layers.push(info);',
      '      } catch(e){}',
      '    }',
      '    JSON.stringify(result);',
      '  }',
      '} catch (e) {',
      '  JSON.stringify({ success: false, error: e.toString() });',
      '}'
    ].join('\n')
  }
}

module.exports = { JSXBuilder }
