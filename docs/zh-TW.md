# 繁體中文（zh-TW）在地化

這是 Rumi-3653 fork 的自用分支 `zh-tw`，上游 storytold/artcraft 沒有多語系機制。

## 運作方式

| 版本        | 做法                                                                                     | 位置                                                    |
|-------------|------------------------------------------------------------------------------------------|---------------------------------------------------------|
| Tauri 版    | 執行期字典翻譯：MutationObserver 把畫面上的英文文字節點與 placeholder/title 換成中文     | `frontend/apps/artcraft/app/src/i18n/`                  |
| native 版   | `tr("English")` 查表，包在 widgets／toast 等共用元件與零散字串處；另載入微軟正黑體       | `artcraft-native/src/i18n.rs`、`artcraft-native/src/i18n/zh-TW.json` |

- 字典 key 一律是**英文原文**（逐字、含大小寫與標點），value 是中文。查不到就顯示英文，不會壞。
- 含變數的句子用 `{0}`、`{1}` 佔位：`"{0} credits": "{0} 點"`。
- 語言切換：Tauri 版在「設定 → 外觀 → 語言」，預設跟系統語言；native 版在設定對話框「一般」，即時生效，預設繁中（`ARTCRAFT_LANG=en` 強制英文）。
- 上游更新後：`git merge upstream/main`，再跑 `node frontend/tools/i18n/extract.mjs` 列出新的未翻譯字串補進字典。

## 術語表

| English                         | 繁中               | 備註                                  |
|---------------------------------|--------------------|---------------------------------------|
| Generate                        | 生成               |                                       |
| Prompt                          | 提示詞             |                                       |
| Negative prompt                 | 負面提示詞         |                                       |
| Model                           | 模型               |                                       |
| Credits                         | 點數               | "10 credits" → 10 點                  |
| Reference / Reference image     | 參考 / 參考圖      |                                       |
| Image / Video / Audio           | 圖片 / 影片 / 音訊 |                                       |
| Library                         | 媒體庫             |                                       |
| Upload / Download               | 上傳 / 下載        |                                       |
| Aspect ratio                    | 長寬比             |                                       |
| Resolution / Quality            | 解析度 / 品質      |                                       |
| Duration                        | 時長               |                                       |
| Sign in / Sign up / Sign out    | 登入 / 註冊 / 登出 | Log in / Log out 同                   |
| Account / Settings              | 帳號 / 設定        |                                       |
| Plan / Subscription / Upgrade   | 方案 / 訂閱 / 升級 |                                       |
| Character / Scene / Stage       | 角色 / 場景 / 舞台 |                                       |
| Canvas / Layer                  | 畫布 / 圖層        |                                       |
| Inpaint / Outpaint              | 局部重繪 / 擴圖    |                                       |
| Upscale                         | 放大               |                                       |
| Remove background               | 去背               |                                       |
| Edit / Editor                   | 編輯 / 編輯器      |                                       |
| Queue / Task / Job              | 佇列 / 任務 / 工作 | Enqueued → 已加入佇列                 |
| Keyframe / Start frame / End frame | 關鍵影格 / 首幀 / 尾幀 |                                |
| Lip sync                        | 對嘴               |                                       |
| Voice / Text to speech          | 聲音 / 文字轉語音  |                                       |
| Style / Seed / Batch            | 風格 / 種子 / 批次 |                                       |
| Provider                        | 供應商             |                                       |
| Favorites                       | 收藏               |                                       |
| Project                         | 專案               |                                       |
| Asset                           | 素材               |                                       |
| Camera                          | 攝影機             |                                       |
| Lighting                        | 打光               |                                       |
| Coming soon                     | 即將推出           |                                       |
| Loading... / Uploading...       | 載入中… / 上傳中…  |                                       |
| Cancel / Confirm / Save / Close | 取消 / 確認 / 儲存 / 關閉 |                                |
| Delete / Remove                 | 刪除 / 移除        |                                       |
| Done / Next / Back              | 完成 / 下一步 / 返回 |                                     |

**不翻譯**：ArtCraft、Midjourney、Grok、Sora、Kling、Veo、Seedance、Flux、World Labs、fal、OpenAI、Google、Discord、API、GPU、Beta、PRO 等產品名、模型名、品牌名、技術縮寫；快捷鍵（Ctrl、Shift、Enter）。

**語氣與標點**：台灣用語（影片不是視頻、品質不是質量、設定不是設置、帳號不是賬戶、資料夾不是文件夾）；中文句子用全形標點（，。！？：「」），省略號用「…」；英文按鈕的簡短動詞保持簡短（Generate → 生成，不是「點擊生成」）。
