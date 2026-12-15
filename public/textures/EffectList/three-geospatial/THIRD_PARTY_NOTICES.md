# cesium-geospatial 第三方声明

本文件只登记 `packages/geospatial/src` 的实现依据和 `public/textures/EffectList/three-geospatial` 的自有资产。每项资产只有在许可证状态为 `approved`、清单记录与本声明同步时才允许提交。

## 已批准条目

<!-- effectlist-license:cesium-orthographic-pvs-apache-2.0 -->
### Cesium 1.133.1 orthographic PVS adaptation — Apache-2.0

Copyright 2011-2024 CesiumJS Contributors.

`packages/geospatial/src/bridge/cesium-1.133/orthographicPvs.ts` adapts the installed engine's `Scene/View.js` command collection to a single linear interval for zero-near orthographic cameras. This is a modified source file, not a replacement engine or external renderer. The upstream Cesium license and patent notices are retained in `packages/geospatial/src/source-port/CESIUM-LICENSE.txt`.

<!-- effectlist-license:3d-tiles-renderer-apache-2.0 -->
### 3d-tiles-renderer 0.4.24 source adaptation — Apache-2.0

Copyright 2020 California Institute of Technology.

CameraTransition、Tiles Fade 及选定 GlobeControls/Ellipsoid 裁剪面计算来自固定 0.4.24 源码；修改为 Cesium 类型、事件和渲染接入，未引入来源 controls 或渲染运行库。完整原始许可证保存在 `packages/geospatial/src/source-port/3D-TILES-RENDERER-LICENSE.txt`。

<!-- effectlist-license:three-geospatial-mit -->
### three-geospatial — MIT

Copyright (c) 2024 Shota Matsuda

Permission is hereby granted, free of charge, to any person obtaining a copy of this software and associated documentation files (the "Software"), to deal in the Software without restriction, including without limitation the rights to use, copy, modify, merge, publish, distribute, sublicense, and/or sell copies of the Software, and to permit persons to whom the Software is furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY, FITNESS FOR A PARTICULAR PURPOSE AND NON-INFRINGEMENT. IN NO EVENT SHALL THE AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM, OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE SOFTWARE.

<!-- effectlist-license:three-js-r184-mit -->
### three.js r184 shader reference — MIT

Copyright © 2010-2026 three.js authors. 本案例直接移植 three.js r184 中实际启用的 PMREM、CubeUV IBL、MeshPhysicalMaterial、16×16 `DFGLUTData`、LTC 矩形面光源、TorusKnot、AgX tone mapping、sRGB transfer 与 Dithering 路径；改动只限 Cesium/WebGL2 的资源、uniform 和 shader 载体接口，不把算法替换为自有实现。适用上方 MIT 全文。

<!-- effectlist-license:float16-3.9.3-mit -->
### float16 3.9.3 converter — MIT

Copyright (c) 2017-2025 Kenta Moriuchi. 仅移植数值 converter，不引入 Three 运行时。适用上方 MIT 全文；原始完整许可证另保留在 `packages/geospatial/src/source-port/codecs/FLOAT16-LICENSE.txt`。

<!-- effectlist-license:fflate-0.8.2-mit -->
### fflate 0.8.2 — MIT

Copyright (c) 2023 Arjun Barrett. EXR 压缩/解压使用独立 fflate 依赖，与固定参考编码器相同版本。适用上方 MIT 全文；依赖包保留原始 LICENSE。

<!-- effectlist-license:postprocessing-6.39.1-zlib -->
### postprocessing 6.39.1 shader and pass reference — Zlib

Copyright © 2015 Raoul van Rüschen

This software is provided 'as-is', without any express or implied warranty. In no event will the authors be held liable for any damages arising from the use of this software.

Permission is granted to anyone to use this software for any purpose, including commercial applications, and to alter it and redistribute it freely, subject to the following restrictions:

1. The origin of this software must not be misrepresented; you must not claim that you wrote the original software. If you use this software in a product, an acknowledgment in the product documentation would be appreciated but is not required.
2. Altered source versions must be plainly marked as such, and must not be misrepresented as being the original software.
3. This notice may not be removed or altered from any source distribution.

Lens Flare 直接移植参考 Story 使用的 Mipmap/Kawase、ghost、halo 和 composite pass 拓扑及方程；改动只限 Cesium WebGL2 FBO、纹理和 uniform 接口，不引入 postprocessing 运行时。

<!-- effectlist-license:bruneton-atmosphere-bsd-3-clause -->
### Precomputed Atmospheric Scattering — BSD-3-Clause

Copyright (c) 2017 Eric Bruneton<br>
Copyright (c) 2008 INRIA<br>
All rights reserved.

Redistribution and use in source and binary forms, with or without modification, are permitted provided that the following conditions are met:

1. Redistributions of source code must retain the above copyright notice, this list of conditions and the following disclaimer.
2. Redistributions in binary form must reproduce the above copyright notice, this list of conditions and the following disclaimer in the documentation and/or other materials provided with the distribution.
3. Neither the name of the copyright holders nor the names of its contributors may be used to endorse or promote products derived from this software without specific prior written permission.

THIS SOFTWARE IS PROVIDED BY THE COPYRIGHT HOLDERS AND CONTRIBUTORS "AS IS" AND ANY EXPRESS OR IMPLIED WARRANTIES, INCLUDING, BUT NOT LIMITED TO, THE IMPLIED WARRANTIES OF MERCHANTABILITY AND FITNESS FOR A PARTICULAR PURPOSE ARE DISCLAIMED. IN NO EVENT SHALL THE COPYRIGHT OWNER OR CONTRIBUTORS BE LIABLE FOR ANY DIRECT, INDIRECT, INCIDENTAL, SPECIAL, EXEMPLARY, OR CONSEQUENTIAL DAMAGES (INCLUDING, BUT NOT LIMITED TO, PROCUREMENT OF SUBSTITUTE GOODS OR SERVICES; LOSS OF USE, DATA, OR PROFITS; OR BUSINESS INTERRUPTION) HOWEVER CAUSED AND ON ANY THEORY OF LIABILITY, WHETHER IN CONTRACT, STRICT LIABILITY, OR TORT (INCLUDING NEGLIGENCE OR OTHERWISE) ARISING IN ANY WAY OUT OF THE USE OF THIS SOFTWARE, EVEN IF ADVISED OF THE POSSIBILITY OF SUCH DAMAGE.

<!-- effectlist-license:vthawk-bsm-mit -->
### Cascaded Shadow Maps reference — MIT

Copyright (c) 2019 vtHawk. 本条目适用上方 MIT 全文。

<!-- effectlist-license:mjp-catmull-rom-mit -->
### Catmull-Rom texture sampling reference — MIT

Copyright (c) 2019 MJP. 本条目适用上方 MIT 全文。

<!-- effectlist-license:hillaire-tileable-volume-noise-mit -->
### TileableVolumeNoise — MIT

Copyright (c) 2017 Sébastien Hillaire. 本条目适用上方 MIT 全文。

<!-- effectlist-license:glm-perlin-mit -->
### OpenGL Mathematics Perlin noise — MIT

Copyright (c) 2005 G-Truc Creation. 本迁移选择 GLM 提供的 MIT 选项，适用上方 MIT 全文。

<!-- effectlist-license:poly-haven-wooden-lounge-cc0-1.0 -->
### Poly Haven Wooden Lounge — CC0-1.0

来源：[Poly Haven — Wooden Lounge](https://polyhaven.com/a/wooden_lounge)。该 HDRI 由来源登记为 CC0/Public Domain；仍保留来源名称以便追溯。

<!-- effectlist-license:littlest-tokyo-cc-by-4.0 -->
### Littlest Tokyo — CC-BY-4.0

作品：Littlest Tokyo<br>
作者：Glen Fox（glenatron）<br>
许可：[Creative Commons Attribution 4.0 International](https://creativecommons.org/licenses/by/4.0/)<br>
目标资产：`demos/littlest_tokyo.glb`、`demos/littlest_tokyo_emissive.jpg`、由这两个参考资产确定性生成的 `demos/littlest_tokyo_cesium.glb`

<!-- effectlist-license:nasa-media-guidelines-iss -->
### NASA International Space Station 3D Model

Credit: NASA. 来源：[International Space Station 3D Model](https://science.nasa.gov/resource/international-space-station-3d-model/)。使用须遵守 [NASA Images and Media Usage Guidelines](https://www.nasa.gov/nasa-brand-center/images-and-media/)，不得暗示 NASA 对本项目、产品或服务的认可。

<!-- effectlist-license:yale-bsc5-factual-data -->
### Yale Bright Star Catalog version 5 — factual catalogue data

星表事实数据：Hoffleit, D. 与 Warren, W.H. Jr. (1991)，*The Bright Star Catalogue, 5th Revised Edition*；通过 [CDS VizieR V/50](https://cdsarc.cds.unistra.fr/viz-bin/cat/V/50) 获取。Fedora 的 `starplot-yale5` 数据包将该数据集登记为 `LicenseRef-Not-Copyrightable`。本项目保留目录名称、作者与 CDS 来源归属；10 字节二进制编码和 B−V 色度转换依据 three-geospatial 的 MIT 源码从官方固定宽度目录重复生成，并验证得到原目标 SHA-256。

<!-- effectlist-license:smaa-reference-mit -->
### SMAA reference implementation and lookup data — MIT

The distributed area/search data is extracted from the PNG literals embedded in postprocessing 6.39.1, not regenerated from canonical texture headers. The extraction and channel/row packing are adaptations for Cesium; the postprocessing Zlib notice above also applies. The original SMAA attribution and MIT notice follow.

Copyright (c) 2013 Jorge Jimenez (jorge@iryoku.com)<br>
Copyright (c) 2013 Jose I. Echevarria (joseignacioechevarria@gmail.com)<br>
Copyright (c) 2013 Belen Masia (bmasia@unizar.es)<br>
Copyright (c) 2013 Fernando Navarro (fernandn@microsoft.com)<br>
Copyright (c) 2013 Diego Gutierrez (diegog@unizar.es)

Permission is hereby granted, free of charge, to any person obtaining a copy of this software and associated documentation files (the "Software"), to deal in the Software without restriction, including without limitation the rights to use, copy, modify, merge, publish, distribute, sublicense, and/or sell copies of the Software, and to permit persons to whom the Software is furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all copies or substantial portions of the Software. As clarification, there is no requirement that the copyright notice and permission be included in binary distributions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY, FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM, OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE SOFTWARE.

目标 `area.bin` 与 `search.bin` 从官方仓库固定提交 `71c806a838bdd7d517df19192a20f0c61b3ca29d` 的 `AreaTex.h`、`SearchTex.h` 提取，并分别锁定来源与目标 SHA-256；GPU shader 是针对 Cesium 1.133.1/WebGL2 的独立三阶段重写。

## 待解决条目（禁止资产引用）

以下条目不是许可声明，也不代表允许再分发。若无法取得明确许可，必须按设计文档从许可明确的数据或生成算法从零制作完整等价资产，并以新的 `approved` 条目登记。

<!-- effectlist-license:nvidia-stbn-data-pending -->
### NVIDIA STBN packed data — non-commercial license requires delivery decision

参考项目固定 URL 的 `stbn.bin` 来自 NVIDIA STBN 数据，许可证仅明确授予研究或评估用途的非商业使用，并要求分发时附完整许可证。为保证参考渲染的字节一致性，开发态可从参考项目锁定 URL 读取并校验 SHA-256；在项目明确交付性质并完成许可证决策前，原字节不得加入本仓库 manifest，也不得宣称为可商业分发资产。

<!-- effectlist-license:rawtherapee-hald-pending -->
### RawTherapee Film Simulation Hald collection — NOASSERTION

源 README 只指向 RawTherapee Film Simulation，未逐项声明 194 个颜色数据的许可和商标条件。每个 Hald PNG 在逐项核验或从零生成前禁止加入 manifest。

