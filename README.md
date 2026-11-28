# Graphait

Graphait は、AI との設計相談をグラフで進めるツールです。各ノードには指示と回答が一組ずつ並びます。回答の下に次の指示を書くと、そこから会話が続きます。複数の回答を一つの下書きにつないで、まとめて検討することもできます。

回答の下の文書アイコンを押すとノードが裏返り、そのノードまでの会話をもとにした設計文書を読めます。初回はその場で文書を作成します。合流点では両方の枝を参照し、共通の祖先は一度だけ含めます。設計文書はノードごとに一つ保存され、Markdown ファイルとしてダウンロードできます。

UI の設計方針は [AGENTS.md](AGENTS.md) を参照してください。

グラフ上で右クリックするか F3 キーを押すと、操作を検索できます。画面左下の「操作ガイド」から、マウスとトラックパッドの設定を切り替えられます。

グラフ編集の操作は Blender 4.5.0 の左クリック選択設定を参考にしています。割り当ては[標準キーマップ](https://github.com/blender/blender/blob/v4.5.0/scripts/presets/keyconfig/keymap_data/blender_default.py)、移動方向とズームは [View2D](https://github.com/blender/blender/blob/v4.5.0/source/blender/editors/interface/view2d/view2d_ops.cc)、ノードの扱いは[選択](https://github.com/blender/blender/blob/v4.5.0/source/blender/editors/space_node/node_select.cc)・[編集](https://github.com/blender/blender/blob/v4.5.0/source/blender/editors/space_node/node_edit.cc)・[配線](https://github.com/blender/blender/blob/v4.5.0/source/blender/editors/space_node/node_relationships.cc)の実装を参照しています。
