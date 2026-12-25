Third-party libraries, copies from npm (licences alongside). Two changes, so that the app also starts before iPadOS 16.4: imports by relative path (no import map),
and `static { … }` blocks of three.core.js written as `static _init = ( () => { … } )()`:
- preact 11.3.0 (dist/preact.mjs, hooks/dist/hooks.mjs), MIT
- htm 3.1.1 (dist/htm.module.js), Apache-2.0
- three 0.187.0, MIT: build/three.module.js and build/three.core.js; addons/ holds files from
  examples/jsm/ (controls/OrbitControls, geometries/RoundedBoxGeometry, environments/RoomEnvironment, loaders/GLTFLoader,
  loaders/DRACOLoader, utils/BufferGeometryUtils, utils/SkeletonUtils, libs/meshopt_decoder.module.js
  (meshoptimizer, MIT)) with the same layout;
  draco/ holds examples/jsm/libs/draco/gltf/draco_decoder.wasm and draco_wasm_wrapper.js
  (Draco, Apache-2.0)
They are embedded in the bridge executable so the web app works without internet access.
