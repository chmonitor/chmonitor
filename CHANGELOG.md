# Changelog

All notable changes to this project are documented in this file. Versioned
entries are generated automatically by [release-please](.github/workflows/release-please.yml)
from conventional commits; the `## [Unreleased]` section (when present) is a
human-curated preview of the next release.

## [0.3.19](https://github.com/chmonitor/chmonitor/compare/v0.3.18...v0.3.19) (2027-01-01)


### 🐛 Bug Fixes

* **deps:** raise the dompurify, ws and vite overrides past their advisories ([#4552](https://github.com/chmonitor/chmonitor/issues/4552)) ([c1d27f0](https://github.com/chmonitor/chmonitor/commit/c1d27f074fe262413271d0b7d9a68b460d9cb077))
* **deps:** raise the dompurify, ws and vite overrides past their advisories ([#4556](https://github.com/chmonitor/chmonitor/issues/4556)) ([72ba112](https://github.com/chmonitor/chmonitor/commit/72ba1123bedb12fff01f02ff6b6ceafbc23b5671))
* **rust:** patch audited crates and resync Cargo.lock ([#4557](https://github.com/chmonitor/chmonitor/issues/4557)) ([f0031d5](https://github.com/chmonitor/chmonitor/commit/f0031d5a74f08c61ea2b529fdee851bf9af957f0))
* **sql-builder:** align lexing with ClickHouse ([#4564](https://github.com/chmonitor/chmonitor/issues/4564)) ([da8c080](https://github.com/chmonitor/chmonitor/commit/da8c080b6ae6ba68cb21f1f64ff6b8205ab1a2cc))

## [0.3.18](https://github.com/chmonitor/chmonitor/compare/v0.3.17...v0.3.18) (2026-12-21)


### 🐛 Bug Fixes

* **alerts:** do not count the long-firing marker as an open warning ([#4551](https://github.com/chmonitor/chmonitor/issues/4551)) ([0c71511](https://github.com/chmonitor/chmonitor/commit/0c715117d64c79c6bb06ee2943ef7f5b1328daa1))
* **error-alert:** fire countdown completion outside the state updater ([#4548](https://github.com/chmonitor/chmonitor/issues/4548)) ([15273ea](https://github.com/chmonitor/chmonitor/commit/15273eab9dad4ca8ea67b39369c5470f06c6dbfa))
* **health:** count a merge as stuck by its pace, not by elapsed time alone ([#4553](https://github.com/chmonitor/chmonitor/issues/4553)) ([89ecdc8](https://github.com/chmonitor/chmonitor/commit/89ecdc8ddc4812cc1abe4231b1291e0caacef713))
* **postgres:** reject side-effecting functions in the read-only gate ([#4550](https://github.com/chmonitor/chmonitor/issues/4550)) ([7c3177a](https://github.com/chmonitor/chmonitor/commit/7c3177aefc25408f177edf24a708fbbd1a401b54))

## [0.3.17](https://github.com/chmonitor/chmonitor/compare/v0.3.16...v0.3.17) (2026-12-20)


### ✨ Features

* **alerts:** send Slack alerts as short plain text, written by an LLM when configured ([#4541](https://github.com/chmonitor/chmonitor/issues/4541)) ([0db3e69](https://github.com/chmonitor/chmonitor/commit/0db3e69b7eb9b6e8bb10ca9d97f9b843f71db711))


### 🐛 Bug Fixes

* **advisor:** skip PREWHERE rewrite when WHERE has a top-level OR ([#4543](https://github.com/chmonitor/chmonitor/issues/4543)) ([fdb6a55](https://github.com/chmonitor/chmonitor/commit/fdb6a55dd17dbd1707b1568002511a374198bc43))
* **whats-new:** draft from the CHANGELOG version entries, not the AI recap ([#4539](https://github.com/chmonitor/chmonitor/issues/4539)) ([f68230d](https://github.com/chmonitor/chmonitor/commit/f68230d36ee9bb4b674987af3c51e7588ebf08b8))


### ⚡ Performance

* **query-config:** bound log scans by event_date ([#4544](https://github.com/chmonitor/chmonitor/issues/4544)) ([fa3f630](https://github.com/chmonitor/chmonitor/commit/fa3f6303db46d108620d38e2ab90444a45b541ff))

## [0.3.16](https://github.com/chmonitor/chmonitor/compare/v0.3.15...v0.3.16) (2026-12-20)


### 🐛 Bug Fixes

* **alerts:** bound backup_log on DateTime64 to stop the TYPE_MISMATCH log ([#4534](https://github.com/chmonitor/chmonitor/issues/4534)) ([f22dc12](https://github.com/chmonitor/chmonitor/commit/f22dc12be703bf736eff022bbf0ca269c1b130d3))
* **insights:** skip schema-advisor samples that touch a remote-engine database ([#4536](https://github.com/chmonitor/chmonitor/issues/4536)) ([52f30bd](https://github.com/chmonitor/chmonitor/commit/52f30bd953a03e8a610429a3cf9c5fbd8bd12d4f))
* **peerdb:** report source slots once per peer, not per mirror ([#4537](https://github.com/chmonitor/chmonitor/issues/4537)) ([21cc714](https://github.com/chmonitor/chmonitor/commit/21cc714a3225d8f3d35ae11df5ef7dfb3fd9f019))

## [0.3.15](https://github.com/chmonitor/chmonitor/compare/v0.3.14...v0.3.15) (2026-12-15)


### 🐛 Bug Fixes

* **dashboard:** small code-shape fixes from the comment audit ([#4523](https://github.com/chmonitor/chmonitor/issues/4523)) ([824da44](https://github.com/chmonitor/chmonitor/commit/824da446f760b0f1dfe60aef033251462da1ec1e))

## [0.3.14](https://github.com/chmonitor/chmonitor/compare/v0.3.13...v0.3.14) (2026-12-12)


### ✨ Features

* **cloud-hooks:** forward dashboard cron jobs from the single */15 timer ([#4514](https://github.com/chmonitor/chmonitor/issues/4514)) ([13fb112](https://github.com/chmonitor/chmonitor/commit/13fb112425fba1708f1208195f3f50230186f13e))


### 🐛 Bug Fixes

* **kv:** cut free-plan KV writes from the table cache and health probes ([#4515](https://github.com/chmonitor/chmonitor/issues/4515)) ([8231301](https://github.com/chmonitor/chmonitor/commit/82313010dc13a9de7326a34d4ada0954c1f1a512))
* **ui:** separate the sidebar badge from the chevron and tighten tab padding ([#4511](https://github.com/chmonitor/chmonitor/issues/4511)) ([726bd1d](https://github.com/chmonitor/chmonitor/commit/726bd1d6aef513e22687b3e697423ed52ef600f7))


### ⚡ Performance

* **kv:** skip unchanged writes in the version and table-existence KV caches ([#4518](https://github.com/chmonitor/chmonitor/issues/4518)) ([e3b92cd](https://github.com/chmonitor/chmonitor/commit/e3b92cde105312db5870173cac54cd6caa124f74))

## [0.3.13](https://github.com/chmonitor/chmonitor/compare/v0.3.12...v0.3.13) (2026-12-10)


### ✨ Features

* **alerts:** set the log alert levels in alerts.yaml ([#4453](https://github.com/chmonitor/chmonitor/issues/4453)) ([73725e4](https://github.com/chmonitor/chmonitor/commit/73725e4840eca490c27354fbe161817d217c62ce))
* **alerts:** set the notification limits in alert settings ([#4455](https://github.com/chmonitor/chmonitor/issues/4455)) ([3e7e48d](https://github.com/chmonitor/chmonitor/commit/3e7e48dda54e6fbf0337217055f613aee2346555))
* **dashboard:** share, view and import saved dashboards ([#4490](https://github.com/chmonitor/chmonitor/issues/4490)) ([469e48b](https://github.com/chmonitor/chmonitor/commit/469e48ba2e29978580ebba11e9e5a4cdea7c8ef9))
* **insights:** browse stored weekly reports ([#4477](https://github.com/chmonitor/chmonitor/issues/4477)) ([e2312d5](https://github.com/chmonitor/chmonitor/commit/e2312d55c2cc9ceb66dbd240165c183f245eb055))
* **query-config:** export packs and enforce minChmVersion ([#4491](https://github.com/chmonitor/chmonitor/issues/4491)) ([ceb02f0](https://github.com/chmonitor/chmonitor/commit/ceb02f097abadfc3312396faee798a61789c6925))


### 🐛 Bug Fixes

* **agent:** frame tool output as untrusted data ([#4494](https://github.com/chmonitor/chmonitor/issues/4494)) ([17e3cd5](https://github.com/chmonitor/chmonitor/commit/17e3cd5c62cd0701cec124ac92e65fc944eb0a08))
* **alerts:** disable save on invalid or unloaded limits ([#4507](https://github.com/chmonitor/chmonitor/issues/4507)) ([d8db020](https://github.com/chmonitor/chmonitor/commit/d8db0206bd1328ae8a6b87b41769857b0107d667))
* **alerts:** save digest and log alert settings as instance settings ([#4454](https://github.com/chmonitor/chmonitor/issues/4454)) ([6049d78](https://github.com/chmonitor/chmonitor/commit/6049d78429ac94bc11e65eb83c6c2def4b88bf67))
* **auth:** match the API path prefix without regard to case ([#4459](https://github.com/chmonitor/chmonitor/issues/4459)) ([77f7076](https://github.com/chmonitor/chmonitor/commit/77f70763dda8a0e4063eda4a8fffcd415e4a47a4))
* **build:** keep hosted analytics keys out of the docker image ([#4508](https://github.com/chmonitor/chmonitor/issues/4508)) ([60e0580](https://github.com/chmonitor/chmonitor/commit/60e05808fb92ef2a8bc9a342189a44fd8e476c89)), closes [#4458](https://github.com/chmonitor/chmonitor/issues/4458)
* **ci:** keep the What's new release PR green ([#4451](https://github.com/chmonitor/chmonitor/issues/4451)) ([3e2b30c](https://github.com/chmonitor/chmonitor/commit/3e2b30cdf35a5edebb2ca7e632bd0a3b1f415bfb))
* **cloud-hooks:** advance the issue cursor only past sent announcements ([#4482](https://github.com/chmonitor/chmonitor/issues/4482)) ([d07d00d](https://github.com/chmonitor/chmonitor/commit/d07d00dc4ddff7a7ad27082f19a9c6d65e208228))
* **cloud-hooks:** escape the NUL separator in fingerprints ([#4480](https://github.com/chmonitor/chmonitor/issues/4480)) ([e6e1ed2](https://github.com/chmonitor/chmonitor/commit/e6e1ed2c94adc86c55a96fcd941f4204941adaf0))
* **cloud-hooks:** stop the default outage logger calling itself ([#4481](https://github.com/chmonitor/chmonitor/issues/4481)) ([9a7ca01](https://github.com/chmonitor/chmonitor/commit/9a7ca01f47c556c839055028b853a3cb8eb50e0c))
* **dashboard:** report the real app version from one source ([#4461](https://github.com/chmonitor/chmonitor/issues/4461)) ([c725c84](https://github.com/chmonitor/chmonitor/commit/c725c84fc7b4f4413d2ab3480562bd0af6c9b39f))
* **dx:** make root pnpm scripts run the real apps ([#4460](https://github.com/chmonitor/chmonitor/issues/4460)) ([e6fe3fa](https://github.com/chmonitor/chmonitor/commit/e6fe3fa6dad2ed024f1d4ca53d44f9939ed7e3e4))
* **health:** arm the sweep master switch for D1 alert destinations ([#4487](https://github.com/chmonitor/chmonitor/issues/4487)) ([6cffa3b](https://github.com/chmonitor/chmonitor/commit/6cffa3b5e79c0f59786dd55891316fb88472646b))
* **health:** claim due digest entries atomically ([#4488](https://github.com/chmonitor/chmonitor/issues/4488)) ([4328c0d](https://github.com/chmonitor/chmonitor/commit/4328c0d82dcd68e06fbef9f18c2992cdaf0a954a))
* **health:** save peerdb mirror rules under the instance owner ([#4509](https://github.com/chmonitor/chmonitor/issues/4509)) ([2781190](https://github.com/chmonitor/chmonitor/commit/2781190b7ab5d0fbfafed7cb4143de1db835b78b)), closes [#4457](https://github.com/chmonitor/chmonitor/issues/4457)
* **insights:** sanitize the ntfy title header ([#4476](https://github.com/chmonitor/chmonitor/issues/4476)) ([102b025](https://github.com/chmonitor/chmonitor/commit/102b0259ee89b77c188d2b85a51aa5a449ad7e21))
* **query:** wait for the host list before querying a custom host ([#4485](https://github.com/chmonitor/chmonitor/issues/4485)) ([1c8b00c](https://github.com/chmonitor/chmonitor/commit/1c8b00c1b1790008c1d6a6ac3751432d75c3747e))
* **security:** bind connection sessions to their user ([#4471](https://github.com/chmonitor/chmonitor/issues/4471)) ([9eeb869](https://github.com/chmonitor/chmonitor/commit/9eeb869e5c436e8853f009b3066d776e069baf52))
* **security:** bind session owner on charts and tables resolve paths ([#4496](https://github.com/chmonitor/chmonitor/issues/4496)) ([c393c24](https://github.com/chmonitor/chmonitor/commit/c393c2466871ffade1c3c9ed9cedb5780ad88d70))
* **security:** bind the session owner in merged diff hosts ([#4498](https://github.com/chmonitor/chmonitor/issues/4498)) ([f0a5386](https://github.com/chmonitor/chmonitor/commit/f0a53866c96423dcaeae709721878f65d36b5516))
* **security:** encrypt alerting and webhook secrets at rest ([#4478](https://github.com/chmonitor/chmonitor/issues/4478)) ([2e4f6a0](https://github.com/chmonitor/chmonitor/commit/2e4f6a06f8484ed9ad5076489e40992d0a1af54a))


### ⚡ Performance

* **api:** cap the generic data endpoint result rows ([#4501](https://github.com/chmonitor/chmonitor/issues/4501)) ([2ece9cd](https://github.com/chmonitor/chmonitor/commit/2ece9cdda821c29899a3905c0fa309462d145612))
* **clickhouse:** enforce the connection pool cap on idle entries ([#4505](https://github.com/chmonitor/chmonitor/issues/4505)) ([bca9395](https://github.com/chmonitor/chmonitor/commit/bca93953f643cc284ebaca179ea5e80d984ddedf))
* **connections:** cache resolved session credentials briefly ([#4502](https://github.com/chmonitor/chmonitor/issues/4502)) ([27eacbd](https://github.com/chmonitor/chmonitor/commit/27eacbd64977a05d07165112326f101642e0d5b9))
* **dashboard:** batch three serial round-trip loops ([#4506](https://github.com/chmonitor/chmonitor/issues/4506)) ([3a9b79c](https://github.com/chmonitor/chmonitor/commit/3a9b79c780cd0ace327e992fc0a5ee82f75bf332))
* **dashboard:** parallelize mentions and reuse hot-path allocations ([#4500](https://github.com/chmonitor/chmonitor/issues/4500)) ([3d99a28](https://github.com/chmonitor/chmonitor/commit/3d99a284e4a19301bc01de96ceb9cb028b24a45e))
* **health:** batch the active alerts snapshot queries ([#4503](https://github.com/chmonitor/chmonitor/issues/4503)) ([d15cea4](https://github.com/chmonitor/chmonitor/commit/d15cea49a08a73c466c0507dfd764ec62bd84d93))
* **health:** batch the alert suggestion metric probes ([#4504](https://github.com/chmonitor/chmonitor/issues/4504)) ([8301f27](https://github.com/chmonitor/chmonitor/commit/8301f27e8f5ef6239dc7bfb1e5a9133c99b1775e))

## [0.3.12](https://github.com/chmonitor/chmonitor/compare/v0.3.11...v0.3.12) (2026-12-03)


### ✨ Features

* **alerts:** cap messages per destination and back off warning reminders ([#4448](https://github.com/chmonitor/chmonitor/issues/4448)) ([cf6931b](https://github.com/chmonitor/chmonitor/commit/cf6931bd2133bb411dbfc4049022068eeba986b7))
* **alerts:** choose the minimum ClickHouse log level that alerts ([#4447](https://github.com/chmonitor/chmonitor/issues/4447)) ([87e01ed](https://github.com/chmonitor/chmonitor/commit/87e01eda589c2c06fbbf1a26092b2bef656f23c3))
* **alerts:** short Slack digest with per-rule detail in the thread ([#4442](https://github.com/chmonitor/chmonitor/issues/4442)) ([0a11370](https://github.com/chmonitor/chmonitor/commit/0a11370e675ef8b62ac6f720d27538f29bbc6b70))
* **docs:** JSON-LD, search titles and markdown alternates on every page ([#4379](https://github.com/chmonitor/chmonitor/issues/4379)) ([4354bdf](https://github.com/chmonitor/chmonitor/commit/4354bdfa1783f01a5dfd1a46cb4e31d7eb9303b6))
* **docs:** seoTitle and git dates in frontmatter, grouped guides sidebar ([#4378](https://github.com/chmonitor/chmonitor/issues/4378)) ([c67be26](https://github.com/chmonitor/chmonitor/commit/c67be26812b698045c7f5312182662e677eeedd0))
* **docs:** sitemap lastmod, llms.txt format, AI crawler robots, asset caching ([#4380](https://github.com/chmonitor/chmonitor/issues/4380)) ([ecff722](https://github.com/chmonitor/chmonitor/commit/ecff722302f452e19913a74b8966bd3dcea08edb))
* **insights:** send weekly reports to Slack webhooks as Block Kit ([#4437](https://github.com/chmonitor/chmonitor/issues/4437)) ([00f6521](https://github.com/chmonitor/chmonitor/commit/00f65217408e87b439d871ea43c017acdaac1d22))
* **peerdb:** group new log patterns into one alert and choose the log level ([#4449](https://github.com/chmonitor/chmonitor/issues/4449)) ([6b61617](https://github.com/chmonitor/chmonitor/commit/6b61617b694dbb58c7f6d8e3af7b9b7ea5eebd8b))
* **slack:** show slash-command query results as Slack-native rows ([#4436](https://github.com/chmonitor/chmonitor/issues/4436)) ([d4752d7](https://github.com/chmonitor/chmonitor/commit/d4752d704aebf5afe5f63a658ba034bd06229e0e))


### 🐛 Bug Fixes

* **agent:** correct query-log windows and stated limits ([#4359](https://github.com/chmonitor/chmonitor/issues/4359)) ([bd0f86c](https://github.com/chmonitor/chmonitor/commit/bd0f86ca13eee7f96d73e22bb5abc52a86da7980))
* **agent:** rate limit follow-up suggestions and pin their model in cloud ([#4358](https://github.com/chmonitor/chmonitor/issues/4358)) ([59b28ba](https://github.com/chmonitor/chmonitor/commit/59b28ba74c1de3c436752319d074e5fd53fc92d0))
* **api:** apply the tables feature permission to explorer reads ([#4368](https://github.com/chmonitor/chmonitor/issues/4368)) ([11ec644](https://github.com/chmonitor/chmonitor/commit/11ec64460accd5bbbd1fd5868e165337b44da813))
* **api:** treat API keys as signed in on demo-host write paths ([#4349](https://github.com/chmonitor/chmonitor/issues/4349)) ([f20c985](https://github.com/chmonitor/chmonitor/commit/f20c9850f24746b306a336e3a352856c1bdfb7fc))
* **auth:** consume device code before issuing the token ([#4344](https://github.com/chmonitor/chmonitor/issues/4344)) ([72d4016](https://github.com/chmonitor/chmonitor/commit/72d40168395b538304379d1682336b5d4cfed0a0))
* **auth:** report store errors and approval races in device login ([#4370](https://github.com/chmonitor/chmonitor/issues/4370)) ([be6042c](https://github.com/chmonitor/chmonitor/commit/be6042cbffa3a831bedcb3c4ee521afb135efac2))
* **billing:** cache only allowed plan decisions ([#4403](https://github.com/chmonitor/chmonitor/issues/4403)) ([47573c1](https://github.com/chmonitor/chmonitor/commit/47573c1358d17f83ec08b068fd234c25cd178d93))
* **billing:** keep event timestamp and Polar ids on timestamp-less upserts ([#4346](https://github.com/chmonitor/chmonitor/issues/4346)) ([7f3cf22](https://github.com/chmonitor/chmonitor/commit/7f3cf22f8cd17a173d81db5964423ee5bc31181a))
* **blog:** override fast-xml-parser to ^5.12.0 ([#4281](https://github.com/chmonitor/chmonitor/issues/4281)) ([577304c](https://github.com/chmonitor/chmonitor/commit/577304c9d204edab939a028dc18a5a2561b3c9c2))
* **blog:** scope undici override to miniflare at ^7.30.1 ([#4289](https://github.com/chmonitor/chmonitor/issues/4289)) ([0b62624](https://github.com/chmonitor/chmonitor/commit/0b626244992e3dc872f75d88862b6be071668918))
* **bug-handler:** scope undici override to miniflare at ^7.30.1 ([#4290](https://github.com/chmonitor/chmonitor/issues/4290)) ([2fbe187](https://github.com/chmonitor/chmonitor/commit/2fbe18725c90ee52baca22871a1cec4313d5fc5f))
* **charts:** average gauge metrics and read the memory limit as total ([#4347](https://github.com/chmonitor/chmonitor/issues/4347)) ([e02bed2](https://github.com/chmonitor/chmonitor/commit/e02bed2eeb0c9a77658d2d00550ac9e031e0ad30))
* **charts:** correct keeper exceptions, disk, memory and load-average SQL ([#4360](https://github.com/chmonitor/chmonitor/issues/4360)) ([8758a71](https://github.com/chmonitor/chmonitor/commit/8758a7169d44bd1f37b99041b8df43ee87d84a55))
* **charts:** fall back when asynchronous_metric_log is missing before 25.6 ([#4416](https://github.com/chmonitor/chmonitor/issues/4416)) ([29c5984](https://github.com/chmonitor/chmonitor/commit/29c5984e8e257c94800e6873e049e2ab923b5a4e))
* **charts:** read cache memory from asynchronous_metric_log before 25.6 ([#4402](https://github.com/chmonitor/chmonitor/issues/4402)) ([b8ea9cf](https://github.com/chmonitor/chmonitor/commit/b8ea9cf1d8bb69e0f9a8130a74528c51410886bb))
* **ci:** correct image tags, smoke base URL and deploy path filters ([#4353](https://github.com/chmonitor/chmonitor/issues/4353)) ([f074f4a](https://github.com/chmonitor/chmonitor/commit/f074f4ad6fc00ad5452d52d35c6b6aedea444130))
* **ci:** diff deploy path filters against the last successful main deploy ([#4406](https://github.com/chmonitor/chmonitor/issues/4406)) ([0775eec](https://github.com/chmonitor/chmonitor/commit/0775eec5dab592afd3f585842f3404acf86307d2))
* **ci:** gate worker bundle on uncompressed size ([#4300](https://github.com/chmonitor/chmonitor/issues/4300)) ([be1c601](https://github.com/chmonitor/chmonitor/commit/be1c60190753b782c278623a166e13c747983857))
* **ci:** parse wrangler KiB/MiB/GiB gzip output in bundle-size gate ([#4283](https://github.com/chmonitor/chmonitor/issues/4283)) ([86307ac](https://github.com/chmonitor/chmonitor/commit/86307ac546e5912feee2de642a20b24d75e9496b))
* **clickhouse-client:** do not require tables that only optional SQL entries use ([#4431](https://github.com/chmonitor/chmonitor/issues/4431)) ([85d80fb](https://github.com/chmonitor/chmonitor/commit/85d80fb44548ca23ca65ff5a1d1be7b91060847c))
* **cloud-hooks:** scope undici override to miniflare at ^7.30.1 ([#4291](https://github.com/chmonitor/chmonitor/issues/4291)) ([4a02b99](https://github.com/chmonitor/chmonitor/commit/4a02b99230819a1f6d25db8088685077b4d9b177))
* **config:** skip unknown ids in feature list env vars ([#4351](https://github.com/chmonitor/chmonitor/issues/4351)) ([a5b8f25](https://github.com/chmonitor/chmonitor/commit/a5b8f254ab26ba290aee9631e5fbd4d3ea565290))
* **connections:** allow editing Postgres connections without a host change ([#4371](https://github.com/chmonitor/chmonitor/issues/4371)) ([cd30d91](https://github.com/chmonitor/chmonitor/commit/cd30d9131d59d99e825a009e873e1ebded3bd356))
* **connections:** keep stored credential fields when editing a connection ([#4352](https://github.com/chmonitor/chmonitor/issues/4352)) ([5e90988](https://github.com/chmonitor/chmonitor/commit/5e9098865816c198895a6b9e0af7127f1a955e60))
* **connections:** require the password when a connection host changes ([#4404](https://github.com/chmonitor/chmonitor/issues/4404)) ([63fbd86](https://github.com/chmonitor/chmonitor/commit/63fbd8646fb2942ad4444cc4cff4649d38492d13))
* **connections:** treat equivalent host URLs as unchanged when editing a connection ([#4434](https://github.com/chmonitor/chmonitor/issues/4434)) ([f5e9407](https://github.com/chmonitor/chmonitor/commit/f5e94075d3f7c38cc352285d5cad8a1911958792))
* **conversations:** parse JSONB messages returned as a string ([#4268](https://github.com/chmonitor/chmonitor/issues/4268)) ([83e0cf8](https://github.com/chmonitor/chmonitor/commit/83e0cf8bd6941416257831c27f54db2ef227080a))
* **dashboard:** keep host in links and fix touch and open-state styles ([#4356](https://github.com/chmonitor/chmonitor/issues/4356)) ([2428061](https://github.com/chmonitor/chmonitor/commit/2428061983cc67faeced8c99a44f3ba84a72da7a))
* **dashboard:** keep table rows when a refresh fails ([#4362](https://github.com/chmonitor/chmonitor/issues/4362)) ([991ea02](https://github.com/chmonitor/chmonitor/commit/991ea026a7acafbb4d2f6d2a49949b03109801e3))
* **dashboard:** never show the previous host's health, insights or topology ([#4361](https://github.com/chmonitor/chmonitor/issues/4361)) ([5c53fc4](https://github.com/chmonitor/chmonitor/commit/5c53fc4d701e946c7a1256ef01d5f60e58ead307))
* **dashboard:** refresh lockfile past fixable advisories ([#4288](https://github.com/chmonitor/chmonitor/issues/4288)) ([c0a750d](https://github.com/chmonitor/chmonitor/commit/c0a750d7c041f3f1d39aae899014784772986739)), closes [#4280](https://github.com/chmonitor/chmonitor/issues/4280)
* **data-table:** export only visible data columns to CSV ([#4363](https://github.com/chmonitor/chmonitor/issues/4363)) ([0ee0342](https://github.com/chmonitor/chmonitor/commit/0ee034281c3552503d074b1fc7a388acacd41a68))
* **deepsec:** bump body-parser and @hono/node-server past advisories ([#4286](https://github.com/chmonitor/chmonitor/issues/4286)) ([101db63](https://github.com/chmonitor/chmonitor/commit/101db63a8da162792fef30b8d614976686970ca7))
* **deps:** override fflate to ^0.7.5 ([#4292](https://github.com/chmonitor/chmonitor/issues/4292)) ([b0dede6](https://github.com/chmonitor/chmonitor/commit/b0dede60762bbe32870b3174f7a21d24a5e407e3))
* **deps:** override minimatch to 11 in the dashboard and deepsec lockfiles ([#4407](https://github.com/chmonitor/chmonitor/issues/4407)) ([9567c53](https://github.com/chmonitor/chmonitor/commit/9567c53eade755de848ace41ba0f84300e2a82ad))
* **deps:** raise ws and fast-xml-parser to patched versions ([#4395](https://github.com/chmonitor/chmonitor/issues/4395)) ([7a2140d](https://github.com/chmonitor/chmonitor/commit/7a2140d811845341ac0aba01fb3d88ece02a626e))
* **deps:** refresh tar, hono and basic-ftp lockfile entries ([#4357](https://github.com/chmonitor/chmonitor/issues/4357)) ([49aec57](https://github.com/chmonitor/chmonitor/commit/49aec577c9d2507583c188fa4a1e702283940945))
* **docs:** answer robots.txt from the Worker so previews disallow crawling ([#4392](https://github.com/chmonitor/chmonitor/issues/4392)) ([dd28f7f](https://github.com/chmonitor/chmonitor/commit/dd28f7f21c459827d315a3e519acd59ee5ece8c6))
* **docs:** inline publisher and site nodes in TechArticle JSON-LD ([#4430](https://github.com/chmonitor/chmonitor/issues/4430)) ([5456892](https://github.com/chmonitor/chmonitor/commit/5456892f8d3dc84b2d8570363264ea890786341a))
* **docs:** link breadcrumb items only to paths that have a page ([#4413](https://github.com/chmonitor/chmonitor/issues/4413)) ([c52ea7a](https://github.com/chmonitor/chmonitor/commit/c52ea7a747815f4c231ba05022631ce804997ac2))
* **docs:** negotiate markdown only for pages that exist, never throw ([#4414](https://github.com/chmonitor/chmonitor/issues/4414)) ([2d6f09e](https://github.com/chmonitor/chmonitor/commit/2d6f09ed088de9b2cb64a951eb2518d82d830f66))
* **docs:** raise undici override to ^7.30.1 ([#4287](https://github.com/chmonitor/chmonitor/issues/4287)) ([b9626ed](https://github.com/chmonitor/chmonitor/commit/b9626edbd4e97f223f1749afb63e819d72f3ea1f))
* **docs:** resolve breadcrumb pages in the server loader ([#4418](https://github.com/chmonitor/chmonitor/issues/4418)) ([da0827d](https://github.com/chmonitor/chmonitor/commit/da0827dd1a58ff7c3f24416893fce46f9840bc68))
* **insights:** send reports to operator webhook URLs the sweep accepts ([#4386](https://github.com/chmonitor/chmonitor/issues/4386)) ([aee510a](https://github.com/chmonitor/chmonitor/commit/aee510a7bfbd97b33fdc505a2daeb32b6637cef9))
* **mcp:** check plan and key scope for bearer MCP callers ([#4366](https://github.com/chmonitor/chmonitor/issues/4366)) ([3c95a31](https://github.com/chmonitor/chmonitor/commit/3c95a31687d2a691048dd73274810012c9d674ee))
* **mcp:** read the Clerk publishable key from CHM_CLERK_PUBLISHABLE_KEY ([#4394](https://github.com/chmonitor/chmonitor/issues/4394)) ([974a97b](https://github.com/chmonitor/chmonitor/commit/974a97b9bc9b9ae6fde388e501d01ca73e00ed7c))
* **net:** dead-letter redirects and trust operator report targets ([#4374](https://github.com/chmonitor/chmonitor/issues/4374)) ([f3b8874](https://github.com/chmonitor/chmonitor/commit/f3b8874ce5576fb5c5a97f2b62033d706a8cb6db))
* **net:** do not treat 304 Not Modified as a blocked redirect ([#4441](https://github.com/chmonitor/chmonitor/issues/4441)) ([81544d3](https://github.com/chmonitor/chmonitor/commit/81544d3d02c53eb3ce3d07b5b5746aed60fe2065))
* **net:** refuse redirects on event, report and Slack sends ([baaa460](https://github.com/chmonitor/chmonitor/commit/baaa460ba46bfaae3dfb1109b4b6c3079bc8e958))
* **net:** use manual redirects with a 3xx check for outbound fetches ([#4345](https://github.com/chmonitor/chmonitor/issues/4345)) ([8e5f3f5](https://github.com/chmonitor/chmonitor/commit/8e5f3f57a8359ceb2093141deb0eb1fcc2eed066))
* **peerdb:** follow redirects for the operator URL, refuse them for saved URLs ([#4417](https://github.com/chmonitor/chmonitor/issues/4417)) ([82c40bd](https://github.com/chmonitor/chmonitor/commit/82c40bdaea91006af959da81615468a7e671795b))
* **query-config:** correct part size, compression rate and replica part counts ([#4348](https://github.com/chmonitor/chmonitor/issues/4348)) ([add0cd7](https://github.com/chmonitor/chmonitor/commit/add0cd767a750687fe437e85ef14e4951265f63b))
* **release:** open a PR for What's new notes instead of pushing to main ([#4301](https://github.com/chmonitor/chmonitor/issues/4301)) ([44b1f30](https://github.com/chmonitor/chmonitor/commit/44b1f300ca41f71ee0f8da7cfa3b3f5b29a576d3))
* **scripts:** audit the SQL variant the server would run, including requires entries ([#4429](https://github.com/chmonitor/chmonitor/issues/4429)) ([cd2b58e](https://github.com/chmonitor/chmonitor/commit/cd2b58e2f17be94d83588355234e30e5cad34ea3))
* **scripts:** write the support matrix to the live docs page ([#4391](https://github.com/chmonitor/chmonitor/issues/4391)) ([99b801e](https://github.com/chmonitor/chmonitor/commit/99b801e20efc86a33c7283eb01c360ba8a57f387))
* **sql-builder:** harden table function validation ([e41a0af](https://github.com/chmonitor/chmonitor/commit/e41a0af71cbefcd6fb4144998f56362c973fa581))
* **sql-console:** stop polling query_log on error or after 10 tries ([#4364](https://github.com/chmonitor/chmonitor/issues/4364)) ([dd07343](https://github.com/chmonitor/chmonitor/commit/dd07343febcaeddf6f1d7495d80072e59756cbdc))
* **tracking:** default the events table to the app database ([#4354](https://github.com/chmonitor/chmonitor/issues/4354)) ([c18d9d2](https://github.com/chmonitor/chmonitor/commit/c18d9d2370dec7bfc2465c09d45d7b531a1203ee))


### ⚡ Performance

* **billing:** cache denied plan checks for 10 seconds ([#4438](https://github.com/chmonitor/chmonitor/issues/4438)) ([489e426](https://github.com/chmonitor/chmonitor/commit/489e426cc010a0bf7557df1195f96cd5c111280f))

## [0.3.11](https://github.com/chmonitor/chmonitor/compare/v0.3.10...v0.3.11) (2026-11-04)


### ✨ Features

* **nav:** list every group page on hubs and the hover flyout, with pins ([#4266](https://github.com/chmonitor/chmonitor/issues/4266)) ([6996440](https://github.com/chmonitor/chmonitor/commit/6996440f313a6089db3afa9b926abb8d98da2a31))


### 🐛 Bug Fixes

* **sidebar:** add a small gap between menu rows ([#4263](https://github.com/chmonitor/chmonitor/issues/4263)) ([c6c3524](https://github.com/chmonitor/chmonitor/commit/c6c3524441fb031795e9e0d45880c909bf2accf2))

## [0.3.10](https://github.com/chmonitor/chmonitor/compare/v0.3.9...v0.3.10) (2026-11-03)


### ✨ Features

* **agent:** persist conversations under trusted-proxy auth ([#4229](https://github.com/chmonitor/chmonitor/issues/4229)) ([0bcdbf8](https://github.com/chmonitor/chmonitor/commit/0bcdbf81be6a43b7646f18279efab712ee59d833))
* **alerts:** compact one-line Slack alert message ([#4243](https://github.com/chmonitor/chmonitor/issues/4243)) ([ab6bcab](https://github.com/chmonitor/chmonitor/commit/ab6bcab2153532d5b398377418aab4de4293bc91))
* **alerts:** draw the Slack digest as a table ([#4256](https://github.com/chmonitor/chmonitor/issues/4256)) ([33c8a61](https://github.com/chmonitor/chmonitor/commit/33c8a617e16c69442b6cfa09e97f4c0081970880)), closes [#4246](https://github.com/chmonitor/chmonitor/issues/4246)
* **alerts:** group digest rows by rule ([#4250](https://github.com/chmonitor/chmonitor/issues/4250)) ([fbaa822](https://github.com/chmonitor/chmonitor/commit/fbaa822f9474a9b5aeb122150f6191f93155f7c6)), closes [#4246](https://github.com/chmonitor/chmonitor/issues/4246)
* **alerts:** group Slack custom webhook targets per sweep ([#4231](https://github.com/chmonitor/chmonitor/issues/4231)) ([d5dac73](https://github.com/chmonitor/chmonitor/commit/d5dac7378d9f78d0135ab3fbefab5eea494d34a3)), closes [#4230](https://github.com/chmonitor/chmonitor/issues/4230)
* **alerts:** keep one standing Slack bot message and thread the changes ([#4260](https://github.com/chmonitor/chmonitor/issues/4260)) ([5753304](https://github.com/chmonitor/chmonitor/commit/57533044275917854fa9990d07d7c96037e1079c))
* **alerts:** send a delta line for open-rule updates, drop shared host column ([#4251](https://github.com/chmonitor/chmonitor/issues/4251)) ([82c47d6](https://github.com/chmonitor/chmonitor/commit/82c47d67fd1f6bd49dbfb039531a3076dfe66dca))
* **alerts:** send the Slack digest as compact text with a footer ([#4262](https://github.com/chmonitor/chmonitor/issues/4262)) ([c6410b5](https://github.com/chmonitor/chmonitor/commit/c6410b528b23768a418bba7e94bbbefc2bee3c35)), closes [#4246](https://github.com/chmonitor/chmonitor/issues/4246)
* **alerts:** thread Slack alert details and edit on recovery ([#4244](https://github.com/chmonitor/chmonitor/issues/4244)) ([e556428](https://github.com/chmonitor/chmonitor/commit/e5564283bc376e87d87d144dce98c3ad32543e56))
* **insights:** copyable coding-agent prompt to fix an insight on your setup ([#4224](https://github.com/chmonitor/chmonitor/issues/4224)) ([a4aff6f](https://github.com/chmonitor/chmonitor/commit/a4aff6fe13d49cf231a62efc6c2afd3f418e6fe8))
* **sql-editor:** schema-aware typeahead completion ([#4200](https://github.com/chmonitor/chmonitor/issues/4200)) ([a5dc22d](https://github.com/chmonitor/chmonitor/commit/a5dc22d760e50d01e9b3f62beff109b7198e177b))
* **usage:** tabs, daily chart and full-width hour heatmap on the user usage page ([#4223](https://github.com/chmonitor/chmonitor/issues/4223)) ([8dca262](https://github.com/chmonitor/chmonitor/commit/8dca262301fb7b76c71fca01670c7a5ab8c5a616))


### 🐛 Bug Fixes

* **advisor:** keep whitespace before the next clause in PREWHERE rewrites ([#4236](https://github.com/chmonitor/chmonitor/issues/4236)) ([ae729ae](https://github.com/chmonitor/chmonitor/commit/ae729ae2bb4ff1bb5313e808f7f34cb489e9ab38)), closes [#4235](https://github.com/chmonitor/chmonitor/issues/4235)
* **alerts:** send Slack digests only when open findings change ([#4255](https://github.com/chmonitor/chmonitor/issues/4255)) ([ffb6e2b](https://github.com/chmonitor/chmonitor/commit/ffb6e2b38655a7416f5a4350778aa905dcb4f609)), closes [#4246](https://github.com/chmonitor/chmonitor/issues/4246)
* **api:** return a JSON 500 when settings-diff or schema-diff throws ([#4197](https://github.com/chmonitor/chmonitor/issues/4197)) ([0c2d544](https://github.com/chmonitor/chmonitor/commit/0c2d5442ce4cd6b50328a464107075c5924fa45b))
* **attribution:** tag explain and browser-proxy queries with their editor source ([#4196](https://github.com/chmonitor/chmonitor/issues/4196)) ([3fc7ee4](https://github.com/chmonitor/chmonitor/commit/3fc7ee4bc3aa548adc24c1455dc1f57c90dce752))
* **cli:** run the Cargo.lock sync online so CI can resolve the index ([#4189](https://github.com/chmonitor/chmonitor/issues/4189)) ([c023c5d](https://github.com/chmonitor/chmonitor/commit/c023c5d85b7dcdbd04e4c686a35f5af6ee763d2d))
* **cli:** sync the chmonitor Cargo.lock entry before the crates.io publish ([#4187](https://github.com/chmonitor/chmonitor/issues/4187)) ([57b2570](https://github.com/chmonitor/chmonitor/commit/57b25706080558d8cea723ca457e932911f2f5d4))
* **connections:** attribute the Test connection query ([#4195](https://github.com/chmonitor/chmonitor/issues/4195)) ([2bad367](https://github.com/chmonitor/chmonitor/commit/2bad3677c0421e40a2c735ae30b768029b174663))
* **deps:** bump undici in telemetry and landing lockfiles ([#4253](https://github.com/chmonitor/chmonitor/issues/4253)) ([b90ff9a](https://github.com/chmonitor/chmonitor/commit/b90ff9a2332e31c8dc135191ba584d4cab5089f7))
* **mobile:** 12px minimum text on phones and room for the assistant button ([#4212](https://github.com/chmonitor/chmonitor/issues/4212)) ([d27ec6c](https://github.com/chmonitor/chmonitor/commit/d27ec6c9a16376fa7a1237ae616ed2b40e716e55))
* **mobile:** 44px touch areas for small standalone links and buttons ([#4222](https://github.com/chmonitor/chmonitor/issues/4222)) ([492c18d](https://github.com/chmonitor/chmonitor/commit/492c18d9366f1738d5fb08dc9eb9ce36dec02b93))
* **mobile:** 44px touch targets for chips, pins, chart actions and row chevrons ([#4214](https://github.com/chmonitor/chmonitor/issues/4214)) ([69d5f7f](https://github.com/chmonitor/chmonitor/commit/69d5f7f8bd59f3b761e0b451ecd4a85bc407d617))
* **mobile:** let visitors dismiss the demo outage notice ([#4221](https://github.com/chmonitor/chmonitor/issues/4221)) ([2f71969](https://github.com/chmonitor/chmonitor/commit/2f71969c29b5981d34451c10795be76cf373cb5c))
* **mobile:** never open the agent settings drawer on phones at load ([#4215](https://github.com/chmonitor/chmonitor/issues/4215)) ([bf5f7c7](https://github.com/chmonitor/chmonitor/commit/bf5f7c79c26d66b4a81c61957b3d0750ed15b3e3))
* **mobile:** raise sub-12px text to 12px on phones ([#4220](https://github.com/chmonitor/chmonitor/issues/4220)) ([38a8193](https://github.com/chmonitor/chmonitor/commit/38a8193541da70b813519b773b0757b72837bdb2))
* **mobile:** show the demo outage notice without shifting the page ([#4213](https://github.com/chmonitor/chmonitor/issues/4213)) ([c402aad](https://github.com/chmonitor/chmonitor/commit/c402aad7a61bdd2d056ed97bb7711a682d7e3397))
* **query-config:** run detached-parts-triage and unused-projections on ClickHouse 23.3 ([#4211](https://github.com/chmonitor/chmonitor/issues/4211)) ([f55038e](https://github.com/chmonitor/chmonitor/commit/f55038e7a6fe7e1147cd21759ea2e80b2109d21c))
* **smoke:** report a demo outage as a warning, keep real failures red ([#4203](https://github.com/chmonitor/chmonitor/issues/4203)) ([344a689](https://github.com/chmonitor/chmonitor/commit/344a6890946caef7ab5e55c82bcc0842d68b4a97))


### ⚡ Performance

* **dashboard:** load Sentry and PostHog when the browser is idle ([#4218](https://github.com/chmonitor/chmonitor/issues/4218)) ([e08cf2e](https://github.com/chmonitor/chmonitor/commit/e08cf2ee3fbc7cd05fea736fa80792cdee537a80))
* **mobile:** pause the health and topology tickers while the tab is hidden ([#4216](https://github.com/chmonitor/chmonitor/issues/4216)) ([377aadf](https://github.com/chmonitor/chmonitor/commit/377aadf2e495ec702d13cee8e3764cf1a9679298))

## [0.3.9](https://github.com/chmonitor/chmonitor/compare/v0.3.8...v0.3.9) (2026-10-24)


### ✨ Features

* **advisor:** recommend-only optimization plan tab and agent tool ([#4163](https://github.com/chmonitor/chmonitor/issues/4163)) ([8e398b4](https://github.com/chmonitor/chmonitor/commit/8e398b484f0f8da1cdc181ef2e0a104317826bff))
* **alerts:** structured alert block for agents on opted-in webhook targets ([#4176](https://github.com/chmonitor/chmonitor/issues/4176)) ([ef328f7](https://github.com/chmonitor/chmonitor/commit/ef328f734861a750ed53818477dd491d538eedbc))
* **alerts:** thread repeat alerts under the first message on Matrix and Telegram ([#4161](https://github.com/chmonitor/chmonitor/issues/4161)) ([e88b76f](https://github.com/chmonitor/chmonitor/commit/e88b76f9711b94971b24ddd80b282e95a4dde06b))
* **alerts:** top contributors in the opt-in webhook details block ([#4173](https://github.com/chmonitor/chmonitor/issues/4173)) ([f1b46c8](https://github.com/chmonitor/chmonitor/commit/f1b46c83e651df8cc5211f6e127175c088208f5c))
* **clickhouse:** tag dashboard queries with user, source and version, plus a Dashboard Usage page ([#4165](https://github.com/chmonitor/chmonitor/issues/4165)) ([9dd8a15](https://github.com/chmonitor/chmonitor/commit/9dd8a15aeec3a858532ae384894c23e494e1bdc6))
* **mcp:** read-only get_current_findings tool ([#4169](https://github.com/chmonitor/chmonitor/issues/4169)) ([bca3a3a](https://github.com/chmonitor/chmonitor/commit/bca3a3af2a85c865d5822b348a3b78d712e305c0))
* **queries:** Dashboard Usage analytics, global and per user ([#4177](https://github.com/chmonitor/chmonitor/issues/4177)) ([7ae7968](https://github.com/chmonitor/chmonitor/commit/7ae79683800a86c86fd60a5c830af5e26ea6cf3f))
* **security:** opt-in replica drift in the access matrix ([#4160](https://github.com/chmonitor/chmonitor/issues/4160)) ([2dd63c9](https://github.com/chmonitor/chmonitor/commit/2dd63c9998c115cf3d5d021e4a8f95a48e61e9dc))
* **users:** activity, last login, per-user detail and related links on the users page ([#4175](https://github.com/chmonitor/chmonitor/issues/4175)) ([2876b92](https://github.com/chmonitor/chmonitor/commit/2876b92de1139a9aaea745dc3b23c82904b517de))


### 🐛 Bug Fixes

* **agent:** redact table-function credentials, emails and IPs in agent errors ([#4167](https://github.com/chmonitor/chmonitor/issues/4167)) ([701e714](https://github.com/chmonitor/chmonitor/commit/701e714d745c763912704ae0b6561bb5e09e63f8))
* **clickhouse:** keep both attribution carriers identical, show the comment for connection queries ([#4174](https://github.com/chmonitor/chmonitor/issues/4174)) ([e2aa350](https://github.com/chmonitor/chmonitor/commit/e2aa350d0eb6562806d46448a21241118e71463c))
* **clickhouse:** keep node:async_hooks out of the client graph ([#4178](https://github.com/chmonitor/chmonitor/issues/4178)) ([cf9a9fb](https://github.com/chmonitor/chmonitor/commit/cf9a9fbf2a220a85e0dd10e94e7426f5ead7d6db))
* **deps:** patch zod and astro advisories in the lockfiles ([#4185](https://github.com/chmonitor/chmonitor/issues/4185)) ([8e4b8e0](https://github.com/chmonitor/chmonitor/commit/8e4b8e0265b83c29b90dc56a7022fec78ce7a0d1))
* **landing:** pin astro to 7.3.8 so the build runs on Node 22.23.3 ([#4186](https://github.com/chmonitor/chmonitor/issues/4186)) ([260d197](https://github.com/chmonitor/chmonitor/commit/260d1977f4549a9373fca622baa977af8c82b20b))
* **queries:** default the usage top chart to the user dimension ([#4179](https://github.com/chmonitor/chmonitor/issues/4179)) ([153fe7c](https://github.com/chmonitor/chmonitor/commit/153fe7c4f16545eeb007a195edc3686e2ffbf1be))
* **replication:** show 'not used' and skip queue alerts on hosts without replicated tables ([#4159](https://github.com/chmonitor/chmonitor/issues/4159)) ([da4cadd](https://github.com/chmonitor/chmonitor/commit/da4caddbb1267035e122ec1197d7d1479c75ce4b))
* **replication:** show not-used state on health checks, agent tool, insights and summary chart ([#4171](https://github.com/chmonitor/chmonitor/issues/4171)) ([c58d9b1](https://github.com/chmonitor/chmonitor/commit/c58d9b1bd815e6f02cf5f7cd36766da2cdc77721))
* **sidebar:** show a group's count only while the group is closed ([#4166](https://github.com/chmonitor/chmonitor/issues/4166)) ([c6ab79e](https://github.com/chmonitor/chmonitor/commit/c6ab79e55cf8e58b3ed084accd76c944a68c2a73))

## [0.3.8](https://github.com/chmonitor/chmonitor/compare/v0.3.7...v0.3.8) (2026-10-23)


### ✨ Features

* **advisor:** add a read-only detached parts triage agent tool ([#4122](https://github.com/chmonitor/chmonitor/issues/4122)) ([2ed07db](https://github.com/chmonitor/chmonitor/commit/2ed07db0c6f29c63e691dde0cc0813cc1df1d492))
* **advisor:** question mismatched codecs and size savings from the measured ratio ([#4083](https://github.com/chmonitor/chmonitor/issues/4083)) ([223a362](https://github.com/chmonitor/chmonitor/commit/223a362724ba35ebe013e02b7f7ce363f293ae08))
* **advisor:** surface unread tables and unused projections as an insight and an agent tool ([#4112](https://github.com/chmonitor/chmonitor/issues/4112)) ([464ad3c](https://github.com/chmonitor/chmonitor/commit/464ad3c8cd82eba48035ca2c446791221b5ccfb1))
* **agent:** add explain_clickhouse_symbol docs lookup tool ([#3846](https://github.com/chmonitor/chmonitor/issues/3846)) ([862a58f](https://github.com/chmonitor/chmonitor/commit/862a58f00bebe68244e9f8044bd20944485260fe))
* **agent:** add settings-audit skill ([#3847](https://github.com/chmonitor/chmonitor/issues/3847)) ([76ac8a9](https://github.com/chmonitor/chmonitor/commit/76ac8a913c38a050399d58b12a0ad2c40e96e001))
* **agent:** auto-enable PeerDB and Postgres tools when configured and reachable ([#3778](https://github.com/chmonitor/chmonitor/issues/3778)) ([b59ac90](https://github.com/chmonitor/chmonitor/commit/b59ac90e3894fbc084adaf314ddc901d98da32ff))
* **alerts:** add a built-in rule for dictionaries that fail to load ([#3959](https://github.com/chmonitor/chmonitor/issues/3959)) ([b2dab17](https://github.com/chmonitor/chmonitor/commit/b2dab17dac91434a41a94ef62110d878f3863434)), closes [#3904](https://github.com/chmonitor/chmonitor/issues/3904)
* **alerts:** add a built-in rule for stuck Distributed send queues ([#3940](https://github.com/chmonitor/chmonitor/issues/3940)) ([82ac5c2](https://github.com/chmonitor/chmonitor/commit/82ac5c27d9f662462dd71b4aa5c1e75cee3e2cb9)), closes [#3902](https://github.com/chmonitor/chmonitor/issues/3902)
* **alerts:** add an opt-in detached parts review alert ([#4117](https://github.com/chmonitor/chmonitor/issues/4117)) ([ac4e0ed](https://github.com/chmonitor/chmonitor/commit/ac4e0edb247d07b43b4ec94b92f197eca2ea2530))
* **alerts:** alert when running queries approach max_concurrent_queries ([#3950](https://github.com/chmonitor/chmonitor/issues/3950)) ([1736090](https://github.com/chmonitor/chmonitor/commit/17360908614d5b027d5763e01c474c556a835c71)), closes [#3903](https://github.com/chmonitor/chmonitor/issues/3903)
* **alerts:** deployment name, dashboard link and metadata in alerts ([#3784](https://github.com/chmonitor/chmonitor/issues/3784)) ([49426b9](https://github.com/chmonitor/chmonitor/commit/49426b97e179bf59a607fe452de2bdfe6193e9c5)), closes [#3783](https://github.com/chmonitor/chmonitor/issues/3783)
* **alerts:** group hookshot and matrix alerts per sweep ([#3884](https://github.com/chmonitor/chmonitor/issues/3884)) ([8410369](https://github.com/chmonitor/chmonitor/commit/8410369834aa5d65b2cf17852e6b197c92d24ced)), closes [#3869](https://github.com/chmonitor/chmonitor/issues/3869)
* **alerts:** group native Matrix alerts into one message per sweep ([#4148](https://github.com/chmonitor/chmonitor/issues/4148)) ([6b2e490](https://github.com/chmonitor/chmonitor/commit/6b2e4908f3d519ce48bb1db4b6c3548c30cfd54f))
* **alerts:** matrix hookshot webhook format ([#3782](https://github.com/chmonitor/chmonitor/issues/3782)) ([36522c3](https://github.com/chmonitor/chmonitor/commit/36522c3f697d95b25e78c565a963fe2ad7fd8710))
* **alerts:** name what count-only rules count ([#3923](https://github.com/chmonitor/chmonitor/issues/3923)) ([d971a4b](https://github.com/chmonitor/chmonitor/commit/d971a4b230f45c1b3240b932a3213a803a9661b9))
* **alerts:** once-until-resolved custom targets and one-line digest reminders ([#3922](https://github.com/chmonitor/chmonitor/issues/3922)) ([2c3fbc3](https://github.com/chmonitor/chmonitor/commit/2c3fbc3dbd209b21bc1b7a1e8d4a6d51bc4fda0e))
* **alerts:** opt-in back-off for repeat reminders while a value stays flat ([#4102](https://github.com/chmonitor/chmonitor/issues/4102)) ([1734d10](https://github.com/chmonitor/chmonitor/commit/1734d108903e266d448700474773ba5ca0c537b2))
* **alerts:** opt-in daily digest of long-firing alerts ([#4137](https://github.com/chmonitor/chmonitor/issues/4137)) ([b3d6b08](https://github.com/chmonitor/chmonitor/commit/b3d6b08fc3660bf996c815b1361b8e922a380ba5))
* **alerts:** page on runaway queries only when the server is critical ([#4142](https://github.com/chmonitor/chmonitor/issues/4142)) ([36501d1](https://github.com/chmonitor/chmonitor/commit/36501d181a455b657fa9d7970ecfb7b813a9af37))
* **alerts:** per-rule cooldown and mute ([#3883](https://github.com/chmonitor/chmonitor/issues/3883)) ([b716a3d](https://github.com/chmonitor/chmonitor/commit/b716a3dbfe33af0013c575cb44457089d33998ba))
* **alerts:** per-severity repeat cooldown ([#4061](https://github.com/chmonitor/chmonitor/issues/4061)) ([d89b799](https://github.com/chmonitor/chmonitor/commit/d89b799c82e66f4c7171859936e45865de5a9bdd))
* **alerts:** repeat pacing in alerts.yaml and an opt-in details block for raw webhooks ([#4128](https://github.com/chmonitor/chmonitor/issues/4128)) ([d203e99](https://github.com/chmonitor/chmonitor/commit/d203e991ea3df80fa1e4f443b1dc95d32c718804))
* **alerts:** send alerts to a Matrix / Element room natively ([#4143](https://github.com/chmonitor/chmonitor/issues/4143)) ([f14834b](https://github.com/chmonitor/chmonitor/commit/f14834ba8b0e603d5935a7909ae237abd4caa195))
* **alerts:** show open time and value change in repeat reminders ([#4078](https://github.com/chmonitor/chmonitor/issues/4078)) ([c9ee276](https://github.com/chmonitor/chmonitor/commit/c9ee276eadca131bab47aa9cfb1d24906f720b2c))
* **alerts:** show the same alert facts on every channel ([#4141](https://github.com/chmonitor/chmonitor/issues/4141)) ([3933a0b](https://github.com/chmonitor/chmonitor/commit/3933a0beef80cca1a90b3f91b9f8a1aae253a9a4))
* **alerts:** skip repeat reminders when the value barely moved ([#4058](https://github.com/chmonitor/chmonitor/issues/4058)) ([2db95b1](https://github.com/chmonitor/chmonitor/commit/2db95b15d617bfc76e05cd5edc2ed21a627df6f4))
* **alerts:** warn when a disk will fill within 24h at the current rate ([#3964](https://github.com/chmonitor/chmonitor/issues/3964)) ([e175304](https://github.com/chmonitor/chmonitor/commit/e1753049e39c5c2756992c24a6b3bc7e7a2ef23a))
* **desk:** add ClickHouse version onboarding audit job ([#3850](https://github.com/chmonitor/chmonitor/issues/3850)) ([511be7f](https://github.com/chmonitor/chmonitor/commit/511be7fc4c12365353130841f9f8bef5aa1a0cd6))
* **docs:** generate column descriptions and settings tiers from ClickHouse ([#3849](https://github.com/chmonitor/chmonitor/issues/3849)) ([177c35d](https://github.com/chmonitor/chmonitor/commit/177c35dc0a16204b656514b85b29decb1a7cfea6))
* **docs:** simpler home page, page header and sidebar ([#3780](https://github.com/chmonitor/chmonitor/issues/3780)) ([0549ea7](https://github.com/chmonitor/chmonitor/commit/0549ea7f7e5ae1c6f5e38f5bffe5d65060189372))
* **insights:** flag tables optimized repeatedly with no new data ([#4116](https://github.com/chmonitor/chmonitor/issues/4116)) ([d10f2f3](https://github.com/chmonitor/chmonitor/commit/d10f2f30413472ae6b0ac85a9260603345b74589))
* **insights:** flag TTL merges that rewrite far more data than is ingested ([#4082](https://github.com/chmonitor/chmonitor/issues/4082)) ([5a65726](https://github.com/chmonitor/chmonitor/commit/5a657266b2cd74c7e93992fc596c0e2cd5f75353))
* **insights:** forecast retention for the table that dominates ingest ([#4106](https://github.com/chmonitor/chmonitor/issues/4106)) ([122e278](https://github.com/chmonitor/chmonitor/commit/122e2783b73d083c54508a879dcddf5b3608dfc4))
* **nav:** collapsible subgroups inside large sidebar groups ([#3776](https://github.com/chmonitor/chmonitor/issues/3776)) ([f5cfbb2](https://github.com/chmonitor/chmonitor/commit/f5cfbb2da02ea303fe241773652586a8e6490478))
* **queries:** per-user charts, KPI tiles, breakdowns and filters on the usage pages ([#4138](https://github.com/chmonitor/chmonitor/issues/4138)) ([4e70a00](https://github.com/chmonitor/chmonitor/commit/4e70a00a1fd555a27fc754ab31177e79b7c4692f))
* **queries:** usage by user page and per-user detail ([#4129](https://github.com/chmonitor/chmonitor/issues/4129)) ([9dab812](https://github.com/chmonitor/chmonitor/commit/9dab8128edf479ee71d1e33d6adb10cb3d10ada0))
* **scripts:** add verify-alerting to check rules and delivery end to end ([#4149](https://github.com/chmonitor/chmonitor/issues/4149)) ([978bf7e](https://github.com/chmonitor/chmonitor/commit/978bf7ec66907641ce5e23cebb332690e37c4b26))
* **scripts:** audit every query on many ClickHouse versions ([#3933](https://github.com/chmonitor/chmonitor/issues/3933)) ([f2dd2d6](https://github.com/chmonitor/chmonitor/commit/f2dd2d637a9c1d2fef5228e596237c779b16a46c))
* **security:** access matrix of users and roles by database and table ([#4131](https://github.com/chmonitor/chmonitor/issues/4131)) ([9023f79](https://github.com/chmonitor/chmonitor/commit/9023f79deb70d43cf05df095d132bbe414c4bd82))
* **security:** row policies and quotas in the access matrix sheets ([#4139](https://github.com/chmonitor/chmonitor/issues/4139)) ([0487dba](https://github.com/chmonitor/chmonitor/commit/0487dba99f66e418df1f7cceca70b7c889c9ae48))
* **storage:** add a detached parts triage view with same-replica coverage ([#4107](https://github.com/chmonitor/chmonitor/issues/4107)) ([f5384c6](https://github.com/chmonitor/chmonitor/commit/f5384c6b4cfacf2d791fe0db4f7b8009ad73936d))
* **storage:** add a hot query shapes view for one table ([#4115](https://github.com/chmonitor/chmonitor/issues/4115)) ([a42b288](https://github.com/chmonitor/chmonitor/commit/a42b288ae09281a9fc91de01e1ce01e8891ab66c))
* **storage:** add an unread tables view over the query log window ([#4081](https://github.com/chmonitor/chmonitor/issues/4081)) ([d8064fc](https://github.com/chmonitor/chmonitor/commit/d8064fc6de8005bcd8bf904994a08562fc0c34ac))
* **storage:** add unread columns and unused projections views ([#4109](https://github.com/chmonitor/chmonitor/issues/4109)) ([3bf3fd1](https://github.com/chmonitor/chmonitor/commit/3bf3fd1adb4f6537f57311f3f97c0b09eca5546c))
* **telemetry:** send usage to the shared telemetry service ([#3829](https://github.com/chmonitor/chmonitor/issues/3829)) ([60d641d](https://github.com/chmonitor/chmonitor/commit/60d641d49fb7ca81cc3d3d7a2820b3aa217567ef))


### 🐛 Bug Fixes

* **agent:** bind search_tools after disabled tools are removed ([#4133](https://github.com/chmonitor/chmonitor/issues/4133)) ([f3f9474](https://github.com/chmonitor/chmonitor/commit/f3f9474b51063a7b20c3fb6fa0f040bf4bce048c))
* **alerting:** disk-time-to-full needs a minimum sample count as well as a 3h span ([#3972](https://github.com/chmonitor/chmonitor/issues/3972)) ([d86a322](https://github.com/chmonitor/chmonitor/commit/d86a32207ca8b2251dbe1f95722b8c984fde9d6b)), closes [#3971](https://github.com/chmonitor/chmonitor/issues/3971)
* **alerts:** add the dashboard link to plain webhook alerts ([#4155](https://github.com/chmonitor/chmonitor/issues/4155)) ([3a35f27](https://github.com/chmonitor/chmonitor/commit/3a35f27f517298c561f5dfdd44ec56659c823ff2))
* **alerts:** count buffered findings delivered only by custom or Matrix ([#4150](https://github.com/chmonitor/chmonitor/issues/4150)) ([31caef4](https://github.com/chmonitor/chmonitor/commit/31caef440b48339221c2ed23cddfb44dc7ae48c0))
* **alerts:** deployment identity missing from 5 channels and every Send test ([#3816](https://github.com/chmonitor/chmonitor/issues/3816)) ([c811274](https://github.com/chmonitor/chmonitor/commit/c8112748fd8b4236cb439b26eb69046940ea6166))
* **alerts:** Discord alerts never ping [@everyone](https://github.com/everyone) ([#3786](https://github.com/chmonitor/chmonitor/issues/3786)) ([b84b169](https://github.com/chmonitor/chmonitor/commit/b84b169b8234379c4a61634c5d444faa74bbf0ee))
* **alerts:** escape alert labels in the browser webhook path ([#3951](https://github.com/chmonitor/chmonitor/issues/3951)) ([72f3dc3](https://github.com/chmonitor/chmonitor/commit/72f3dc32d85343926e0ce52689ad5dcc95fe72fc)), closes [#3907](https://github.com/chmonitor/chmonitor/issues/3907)
* **alerts:** escape operator text in Slack, Google Chat and Teams alerts ([#4147](https://github.com/chmonitor/chmonitor/issues/4147)) ([6cd5530](https://github.com/chmonitor/chmonitor/commit/6cd55305814609886e3f7c70250047680f9c9095))
* **alerts:** measure memory-pressure against max_server_memory_usage ([#3926](https://github.com/chmonitor/chmonitor/issues/3926)) ([773e2dd](https://github.com/chmonitor/chmonitor/commit/773e2dd16e07f198c898a5abeb46db64cab46033)), closes [#3901](https://github.com/chmonitor/chmonitor/issues/3901)
* **alerts:** name DATABASE_URL first when no metadata database is configured ([#4077](https://github.com/chmonitor/chmonitor/issues/4077)) ([ecbdeca](https://github.com/chmonitor/chmonitor/commit/ecbdeca244aa5d5fb6f38db04a8d3e957c1555e9))
* **alerts:** re-check saved ntfy URLs on every send ([#4144](https://github.com/chmonitor/chmonitor/issues/4144)) ([de1c26c](https://github.com/chmonitor/chmonitor/commit/de1c26cd53e7cb1d02c3786f68259bd48607e99d))
* **alerts:** re-check saved webhook routes on every send ([#4151](https://github.com/chmonitor/chmonitor/issues/4151)) ([fad940f](https://github.com/chmonitor/chmonitor/commit/fad940f16696c451dbe0fc75ff8377279a1a75d2))
* **alerts:** record ACK-silenced alerts in history ([#3815](https://github.com/chmonitor/chmonitor/issues/3815)) ([94f4552](https://github.com/chmonitor/chmonitor/commit/94f455264f20d82dd81323185a70d2903b959ec0)), closes [#3805](https://github.com/chmonitor/chmonitor/issues/3805)
* **alerts:** refuse redirects in the webhook proxy and healthchecks pings ([#4153](https://github.com/chmonitor/chmonitor/issues/4153)) ([e6522fe](https://github.com/chmonitor/chmonitor/commit/e6522fe8ef81dd9e6dcf4381d44faf3396e8d810))
* **alerts:** routing-screen test sends carry deployment identity ([#3826](https://github.com/chmonitor/chmonitor/issues/3826)) ([84f3901](https://github.com/chmonitor/chmonitor/commit/84f39016388a2361f0e6f0281f17d22219026ab8))
* **alerts:** single-source the no-backend wording in the remaining stores and routes ([#4100](https://github.com/chmonitor/chmonitor/issues/4100)) ([4056afb](https://github.com/chmonitor/chmonitor/commit/4056afb595891f0dee48b38707ff591a7cc40851))
* **alerts:** stay quiet when no metadata database is configured ([#4064](https://github.com/chmonitor/chmonitor/issues/4064)) ([a44500d](https://github.com/chmonitor/chmonitor/commit/a44500dbc1cbde9bef812e370cdd4b86191b4c74))
* **alerts:** stop backslash-escaping Teams card text ([#4152](https://github.com/chmonitor/chmonitor/issues/4152)) ([5f2fa09](https://github.com/chmonitor/chmonitor/commit/5f2fa095ab8f069b33b514f5deb8bb09ff303b5a))
* **api:** answer 400 when a table query param is missing ([#3939](https://github.com/chmonitor/chmonitor/issues/3939)) ([edd2b2c](https://github.com/chmonitor/chmonitor/commit/edd2b2c24d9ee2c4fa3cff2c19eedb5d99283730)), closes [#3918](https://github.com/chmonitor/chmonitor/issues/3918)
* **api:** check auth before storage flag on pg query route ([#4019](https://github.com/chmonitor/chmonitor/issues/4019)) ([680d5c5](https://github.com/chmonitor/chmonitor/commit/680d5c5164f1f71073c9bcd190d1633dfb2aad31)), closes [#4016](https://github.com/chmonitor/chmonitor/issues/4016)
* **api:** check auth before storage flag on user-connections routes ([#4015](https://github.com/chmonitor/chmonitor/issues/4015)) ([a326df3](https://github.com/chmonitor/chmonitor/commit/a326df388d7c6dd50ae0879cc885b3f6a209135f)), closes [#4013](https://github.com/chmonitor/chmonitor/issues/4013)
* **api:** check sign-in before storage on conversations and dashboards routes ([#4022](https://github.com/chmonitor/chmonitor/issues/4022)) ([7d59046](https://github.com/chmonitor/chmonitor/commit/7d59046c4220e0b49d5a3cf9dc154e30364468ae)), closes [#4020](https://github.com/chmonitor/chmonitor/issues/4020)
* **api:** require sign-in for browser-connections routes in cloud mode ([#3864](https://github.com/chmonitor/chmonitor/issues/3864)) ([60de189](https://github.com/chmonitor/chmonitor/commit/60de1890cd1d8c6b48224cd60cd0860d1f4a7385))
* **api:** require sign-in for mcp server registry in cloud mode ([#3865](https://github.com/chmonitor/chmonitor/issues/3865)) ([e4af872](https://github.com/chmonitor/chmonitor/commit/e4af872d61e5d4b56464d637170eacd4e34ecfaf))
* **api:** require sign-in for peerdb routes in cloud mode ([#3866](https://github.com/chmonitor/chmonitor/issues/3866)) ([50c270b](https://github.com/chmonitor/chmonitor/commit/50c270b06e2e1723d744bd08104ef3359ad4ab4b))
* **api:** require sign-in for pg query route in cloud mode ([#3952](https://github.com/chmonitor/chmonitor/issues/3952)) ([6557020](https://github.com/chmonitor/chmonitor/commit/6557020b45c11b99aba38bce2c60e04de6190d37))
* **api:** require sign-in for slack install in cloud mode ([#3953](https://github.com/chmonitor/chmonitor/issues/3953)) ([0eccaf1](https://github.com/chmonitor/chmonitor/commit/0eccaf1bdf1b91f8cd9752389a57491f81203770))
* **app:** stop breaking hydration with an inline deploy-target script in head ([#4121](https://github.com/chmonitor/chmonitor/issues/4121)) ([7c6addd](https://github.com/chmonitor/chmonitor/commit/7c6addd15296f8a4ee1ea7df780b6a486cea24a3))
* **blog:** date the alert posts so they publish now ([#3790](https://github.com/chmonitor/chmonitor/issues/3790)) ([fdafcd6](https://github.com/chmonitor/chmonitor/commit/fdafcd6059af98a20a4c23728b59ee3654a63b32))
* **charts:** filter real backup failure statuses on a 24.3-safe column ([#3996](https://github.com/chmonitor/chmonitor/issues/3996)) ([e5ad88c](https://github.com/chmonitor/chmonitor/commit/e5ad88ce900d24f09d8e2bb556b27cdf8c5ded0a)), closes [#3955](https://github.com/chmonitor/chmonitor/issues/3955)
* **charts:** key MV refresh failures on exception for 24.x and in the drill-down ([#3999](https://github.com/chmonitor/chmonitor/issues/3999)) ([addad32](https://github.com/chmonitor/chmonitor/commit/addad3231322717497f17b94fec9197a81a86505)), closes [#3960](https://github.com/chmonitor/chmonitor/issues/3960)
* **charts:** read real global thread metrics in thread-pool-utilization ([#3935](https://github.com/chmonitor/chmonitor/issues/3935)) ([406b688](https://github.com/chmonitor/chmonitor/commit/406b6882d6977c545a0733fff8ab91b1e6556a90)), closes [#3916](https://github.com/chmonitor/chmonitor/issues/3916)
* **charts:** run connections-http on 23.x without HTTPConnectionsTotal ([#3994](https://github.com/chmonitor/chmonitor/issues/3994)) ([9c9a4de](https://github.com/chmonitor/chmonitor/commit/9c9a4de2007be6190254d2293cfc2f5b82b4617d)), closes [#3974](https://github.com/chmonitor/chmonitor/issues/3974)
* **ci:** wait for postgres over TCP in pg integration job ([#3831](https://github.com/chmonitor/chmonitor/issues/3831)) ([e8494cc](https://github.com/chmonitor/chmonitor/commit/e8494ccc2a0470eb512f795e4710422ecbdbb317))
* **clickhouse-client:** drop session_timezone below ClickHouse 23.8 ([#3985](https://github.com/chmonitor/chmonitor/issues/3985)) ([3904fd7](https://github.com/chmonitor/chmonitor/commit/3904fd7e6cc5e1f17382ae967b314273041ab84c)), closes [#3948](https://github.com/chmonitor/chmonitor/issues/3948)
* **clickhouse-client:** treat merge() with no matching tables as missing table ([#4021](https://github.com/chmonitor/chmonitor/issues/4021)) ([58af2de](https://github.com/chmonitor/chmonitor/commit/58af2deb6f008b114999d92e3af41ccb6038f970)), closes [#4018](https://github.com/chmonitor/chmonitor/issues/4018)
* **client:** classify ClickHouse errors by error type ([#3932](https://github.com/chmonitor/chmonitor/issues/3932)) ([1e39eed](https://github.com/chmonitor/chmonitor/commit/1e39eed5dd696dc53e218f8e50a1621cf1d73d5b)), closes [#3887](https://github.com/chmonitor/chmonitor/issues/3887)
* **client:** match the database when counting a probed table ([#3931](https://github.com/chmonitor/chmonitor/issues/3931)) ([7f548ca](https://github.com/chmonitor/chmonitor/commit/7f548ca6b03b4f6e2f8ce04bd5c0df3f51b4e2a1))
* **cloud-hooks:** skip the usage anomaly when the stats miss the reference day ([#4041](https://github.com/chmonitor/chmonitor/issues/4041)) ([55b9906](https://github.com/chmonitor/chmonitor/commit/55b9906f348e7c9ffa328a197edf35086c9449b0))
* **cloud:** fall back to guest when Clerk never loads ([#3980](https://github.com/chmonitor/chmonitor/issues/3980)) ([3d26cfc](https://github.com/chmonitor/chmonitor/commit/3d26cfcded54124f05da427b711642e8f73cf679))
* **cluster:** skip unavailable replicas in every fan-out query ([#3928](https://github.com/chmonitor/chmonitor/issues/3928)) ([f865db0](https://github.com/chmonitor/chmonitor/commit/f865db0034fcc9fb55276b49b8427459ff45f5c4)), closes [#3894](https://github.com/chmonitor/chmonitor/issues/3894)
* **dashboard:** show detached parts on every server ([#4032](https://github.com/chmonitor/chmonitor/issues/4032)) ([c69d2f8](https://github.com/chmonitor/chmonitor/commit/c69d2f81533063ba5add15613bd464b61e777122))
* **deps:** refresh cloud-hooks lockfile for security advisories ([#4095](https://github.com/chmonitor/chmonitor/issues/4095)) ([d5b5c58](https://github.com/chmonitor/chmonitor/commit/d5b5c588ebbe136ebf084378d0cff1ffb192f1bd))
* **deps:** refresh dashboard lockfile for security advisories ([#4090](https://github.com/chmonitor/chmonitor/issues/4090)) ([bc80423](https://github.com/chmonitor/chmonitor/commit/bc804235a982838fe88ef961083190c0372c4d48))
* **deps:** refresh root and deepsec lockfiles for security advisories ([#4089](https://github.com/chmonitor/chmonitor/issues/4089)) ([20cffcc](https://github.com/chmonitor/chmonitor/commit/20cffcc990717908577fd010185fdeb10fddf9aa))
* **deps:** refresh static site and worker lockfiles for security advisories ([#4088](https://github.com/chmonitor/chmonitor/issues/4088)) ([f9bad72](https://github.com/chmonitor/chmonitor/commit/f9bad72d09723c500603df236d60bb625337cc2b))
* **deps:** update vite past the security advisory range ([#4087](https://github.com/chmonitor/chmonitor/issues/4087)) ([b48a466](https://github.com/chmonitor/chmonitor/commit/b48a466cfa5d30475dc6918a19f652f004d0c75f))
* **findings:** negative-cache a failed table bootstrap per host ([#4073](https://github.com/chmonitor/chmonitor/issues/4073)) ([1aa8781](https://github.com/chmonitor/chmonitor/commit/1aa8781324e681ed379ce37631de742b1969671b))
* **health:** check sign-in directly in custom rule routes ([#3867](https://github.com/chmonitor/chmonitor/issues/3867)) ([3777bc5](https://github.com/chmonitor/chmonitor/commit/3777bc54ea395e1d005231ee5cc438ba8b7c6260))
* **health:** count named webhook targets in the sweep summary ([#4065](https://github.com/chmonitor/chmonitor/issues/4065)) ([69a97f5](https://github.com/chmonitor/chmonitor/commit/69a97f54e53223a7aaf41b9e860fc57889305587))
* **health:** count per-rule webhook routes in the sweep summary ([#4099](https://github.com/chmonitor/chmonitor/issues/4099)) ([3206cef](https://github.com/chmonitor/chmonitor/commit/3206cef7de12ed4aaa28773c1ca633fa2ecc0a36))
* **health:** fan out to a cluster this node belongs to ([#3927](https://github.com/chmonitor/chmonitor/issues/3927)) ([56b9054](https://github.com/chmonitor/chmonitor/commit/56b905443c9ac16bbf9be015e740dce86b1566c5)), closes [#3892](https://github.com/chmonitor/chmonitor/issues/3892)
* **health:** join parts-pressure part_log rate on partition_id ([#3995](https://github.com/chmonitor/chmonitor/issues/3995)) ([412dd8c](https://github.com/chmonitor/chmonitor/commit/412dd8ce33517234fcd8a9578530f57d87fcb87e)), closes [#3979](https://github.com/chmonitor/chmonitor/issues/3979)
* **health:** peerdb alerts honour hysteresis and reset on success ([#4034](https://github.com/chmonitor/chmonitor/issues/4034)) ([5d79ed1](https://github.com/chmonitor/chmonitor/commit/5d79ed1c4698239b5ab11755de297ff822573719))
* **health:** reset the peerdb log-pattern breach streak on a successful sweep ([#4040](https://github.com/chmonitor/chmonitor/issues/4040)) ([b063a1b](https://github.com/chmonitor/chmonitor/commit/b063a1b3d922a8dcc31c731e428bb223ebf4a070)), closes [#4033](https://github.com/chmonitor/chmonitor/issues/4033)
* **health:** resolve per-owner config to a real owner in cloud ([#3981](https://github.com/chmonitor/chmonitor/issues/3981)) ([b793848](https://github.com/chmonitor/chmonitor/commit/b793848e632ca486c1d6366bbe647705e6ced13a)), closes [#3958](https://github.com/chmonitor/chmonitor/issues/3958)
* **health:** say silencing does not apply yet in cloud mode ([#3830](https://github.com/chmonitor/chmonitor/issues/3830)) ([0e7283d](https://github.com/chmonitor/chmonitor/commit/0e7283d645d2523c4cb7676fd5980ba322f5c969)), closes [#3802](https://github.com/chmonitor/chmonitor/issues/3802)
* **health:** show a marker when ack state can't be read ([#3978](https://github.com/chmonitor/chmonitor/issues/3978)) ([dd380b1](https://github.com/chmonitor/chmonitor/commit/dd380b12c9cbbe6deaf2664ad01e1871380b7dd6)), closes [#3965](https://github.com/chmonitor/chmonitor/issues/3965)
* **host-status:** count every cluster when no row is local ([#3930](https://github.com/chmonitor/chmonitor/issues/3930)) ([31da575](https://github.com/chmonitor/chmonitor/commit/31da57573c0b8307ed2cbe62983f9507fa724bd7))
* **insights:** break the import cycle through enrich-config ([#4120](https://github.com/chmonitor/chmonitor/issues/4120)) ([9d5b5d8](https://github.com/chmonitor/chmonitor/commit/9d5b5d8cfdedcf8a28c9d3c083c61bc21090ee3e))
* **insights:** cap enrichment output tokens and let the sweep skip the LLM ([#4119](https://github.com/chmonitor/chmonitor/issues/4119)) ([4aeb5d6](https://github.com/chmonitor/chmonitor/commit/4aeb5d60976e36c0bcf55f05b117edcd0c77fad3))
* **insights:** decline reserved PeerDB host keys in the ClickHouse store ([#4062](https://github.com/chmonitor/chmonitor/issues/4062)) ([7328293](https://github.com/chmonitor/chmonitor/commit/7328293771deb458db0768fde3fab0bf65251754))
* **insights:** log a failed best-effort explain probe once and skip the repeat ([#4101](https://github.com/chmonitor/chmonitor/issues/4101)) ([3d42cb5](https://github.com/chmonitor/chmonitor/commit/3d42cb5a907cc63226cd6a90d8107167da2c576d))
* **insights:** stop re-probing unparsable sampled queries every sweep ([#4066](https://github.com/chmonitor/chmonitor/issues/4066)) ([26bc936](https://github.com/chmonitor/chmonitor/commit/26bc936d4a7dda564c5b3cbe6ce80f3b1eecebf4))
* **insights:** stop telling operators to drop detached parts without a coverage check ([#4080](https://github.com/chmonitor/chmonitor/issues/4080)) ([2a69986](https://github.com/chmonitor/chmonitor/commit/2a6998676a03b25be6a68d0eaaec6e342780a166))
* **landing:** stop telling users to set CHM_LICENSE_KEY ([#4039](https://github.com/chmonitor/chmonitor/issues/4039)) ([221c6e8](https://github.com/chmonitor/chmonitor/commit/221c6e856151bba972d6b5345d3a82e7c2648d44)), closes [#4030](https://github.com/chmonitor/chmonitor/issues/4030)
* **peerdb:** back off slot reads for unreachable source peers ([#4074](https://github.com/chmonitor/chmonitor/issues/4074)) ([f85565c](https://github.com/chmonitor/chmonitor/commit/f85565c15caf2915dfbe1f0bb05900a4c78b379a))
* **peerdb:** only ask source peers for replication slots ([#4063](https://github.com/chmonitor/chmonitor/issues/4063)) ([cdb28e8](https://github.com/chmonitor/chmonitor/commit/cdb28e8c2e47626a15c080d8ac476c16acc6278a))
* **pstack:** make the upstream manifest hash reproducible ([#3795](https://github.com/chmonitor/chmonitor/issues/3795)) ([0c0b725](https://github.com/chmonitor/chmonitor/commit/0c0b725cd2c628fd10509f4e21b6ba5f158f3bd3))
* **query-config:** cast memory_usage in top-memory-queries-live ([#3937](https://github.com/chmonitor/chmonitor/issues/3937)) ([8ee548b](https://github.com/chmonitor/chmonitor/commit/8ee548b3f4fe10cc4efcdeeff1b0e99b1fca8bce)), closes [#3920](https://github.com/chmonitor/chmonitor/issues/3920)
* **query-config:** compare failed-queries type as a string ([#3991](https://github.com/chmonitor/chmonitor/issues/3991)) ([2d34372](https://github.com/chmonitor/chmonitor/commit/2d343728ec574e5569132d02d701d1cb28f9e618)), closes [#3956](https://github.com/chmonitor/chmonitor/issues/3956)
* **query-config:** compare settings.changed as a string ([#3936](https://github.com/chmonitor/chmonitor/issues/3936)) ([d4efb52](https://github.com/chmonitor/chmonitor/commit/d4efb525aa7630303b1a6efcb65a9e9d168312c2)), closes [#3913](https://github.com/chmonitor/chmonitor/issues/3913)
* **query-config:** compute async insert flush latency from timestamps ([#3934](https://github.com/chmonitor/chmonitor/issues/3934)) ([61417ba](https://github.com/chmonitor/chmonitor/commit/61417ba5cfa6fa44194d6eaa3019216cbf9e6a6c)), closes [#3911](https://github.com/chmonitor/chmonitor/issues/3911)
* **query-config:** drop analyzer-off settings on ClickHouse 26.9+ ([#3984](https://github.com/chmonitor/chmonitor/issues/3984)) ([6b2eed8](https://github.com/chmonitor/chmonitor/commit/6b2eed880ab8fe2468f032d9a1a589bc79ae32e3))
* **query-config:** drop missing dictionaries columns ([#3875](https://github.com/chmonitor/chmonitor/issues/3875)) ([22285ce](https://github.com/chmonitor/chmonitor/commit/22285ce74c7e3ca7a6534df54bd90e4f7bb34c6a))
* **query-config:** drop missing total_rows from asynchronous-inserts ([#3874](https://github.com/chmonitor/chmonitor/issues/3874)) ([53d04ba](https://github.com/chmonitor/chmonitor/commit/53d04ba09a85ff0f3c56370e9f75d2b4189d327f))
* **query-config:** drop the query-detail 20.0 variant ([#3938](https://github.com/chmonitor/chmonitor/issues/3938)) ([4324f68](https://github.com/chmonitor/chmonitor/commit/4324f68c4454e718baa5811fbeaed5b969984e7d))
* **query-config:** drop the trailing comma in users and roles ([#3992](https://github.com/chmonitor/chmonitor/issues/3992)) ([fc7b122](https://github.com/chmonitor/chmonitor/commit/fc7b122062fed6e58258e9b8bad7357910bf8006)), closes [#3961](https://github.com/chmonitor/chmonitor/issues/3961)
* **query-config:** make running-queries elapsed text run on 23.x ([#3990](https://github.com/chmonitor/chmonitor/issues/3990)) ([9e44f1e](https://github.com/chmonitor/chmonitor/commit/9e44f1ebdee4b8daf6d5c9a51131b339f4d270ed)), closes [#3954](https://github.com/chmonitor/chmonitor/issues/3954)
* **query-config:** mark distributed-ddl-queue unavailable without Keeper ([#3941](https://github.com/chmonitor/chmonitor/issues/3941)) ([dbb7244](https://github.com/chmonitor/chmonitor/commit/dbb7244f3111f45b8807d3ece4060ef0a16cbbfc)), closes [#3919](https://github.com/chmonitor/chmonitor/issues/3919)
* **query-config:** mark view-refreshes optional ([#3993](https://github.com/chmonitor/chmonitor/issues/3993)) ([a60cf83](https://github.com/chmonitor/chmonitor/commit/a60cf83ffcb6a851d3e891a4896677e132673c5d)), closes [#3969](https://github.com/chmonitor/chmonitor/issues/3969)
* **query-config:** move keeper-connections since bounds to real columns ([#3997](https://github.com/chmonitor/chmonitor/issues/3997)) ([37274cb](https://github.com/chmonitor/chmonitor/commit/37274cb0f1fe4ae6366097c96a7bd891767725ca)), closes [#3946](https://github.com/chmonitor/chmonitor/issues/3946)
* **query-config:** read latency_log as LatencyEvent_* histograms ([#4000](https://github.com/chmonitor/chmonitor/issues/4000)) ([71299c8](https://github.com/chmonitor/chmonitor/commit/71299c820003599149b22567f013fd97b5d12c1c)), closes [#3962](https://github.com/chmonitor/chmonitor/issues/3962)
* **query-config:** read log_name from background_schedule_pool_log ([#3989](https://github.com/chmonitor/chmonitor/issues/3989)) ([9bcd706](https://github.com/chmonitor/chmonitor/commit/9bcd70685cba77962d6d1185ea6f814caee6a49d)), closes [#3945](https://github.com/chmonitor/chmonitor/issues/3945)
* **query-config:** read real background_schedule_pool columns ([#3878](https://github.com/chmonitor/chmonitor/issues/3878)) ([64374b9](https://github.com/chmonitor/chmonitor/commit/64374b990da5402c77e428f2940486b6fa94d980))
* **query-config:** read real kafka_consumers columns ([#3877](https://github.com/chmonitor/chmonitor/issues/3877)) ([b863bcb](https://github.com/chmonitor/chmonitor/commit/b863bcba68c83af2b883c6ed10bf79e0ee07ef93))
* **query-config:** read real system.histogram_metrics columns ([#3873](https://github.com/chmonitor/chmonitor/issues/3873)) ([c8a987a](https://github.com/chmonitor/chmonitor/commit/c8a987a2e5cc71a67f7cf7d0337c4fb84ea9e458))
* **query-config:** read real system.scheduler columns ([#3871](https://github.com/chmonitor/chmonitor/issues/3871)) ([4c78ce5](https://github.com/chmonitor/chmonitor/commit/4c78ce5cbc83b3f16a3dc713394d4890fa786336))
* **query-config:** read real system.workloads columns ([#3872](https://github.com/chmonitor/chmonitor/issues/3872)) ([22637c7](https://github.com/chmonitor/chmonitor/commit/22637c70e83e14487abc1a94840b68cd86ef8b1d))
* **query-config:** select real query_condition_cache columns ([#3876](https://github.com/chmonitor/chmonitor/issues/3876)) ([16ae1b9](https://github.com/chmonitor/chmonitor/commit/16ae1b9299b70fed1a904f9def930696983d2e49))
* **query-config:** select real system.keeper_changelogs columns ([#3988](https://github.com/chmonitor/chmonitor/issues/3988)) ([232d0da](https://github.com/chmonitor/chmonitor/commit/232d0daed6f80682b1f47f64085deb0a05660c9d)), closes [#3944](https://github.com/chmonitor/chmonitor/issues/3944)
* **query-config:** select real system.keeper_cluster columns ([#3986](https://github.com/chmonitor/chmonitor/issues/3986)) ([a13dc9b](https://github.com/chmonitor/chmonitor/commit/a13dc9b85cc55d0885915db26bacd581b184e55d)), closes [#3942](https://github.com/chmonitor/chmonitor/issues/3942)
* **query-config:** select real system.keeper_snapshots columns ([#3987](https://github.com/chmonitor/chmonitor/issues/3987)) ([48f43d9](https://github.com/chmonitor/chmonitor/commit/48f43d97e799d3d07cf72f8f043107b27fe93081)), closes [#3943](https://github.com/chmonitor/chmonitor/issues/3943)
* **query-config:** stub clusters-topology columns missing on 23.x ([#4002](https://github.com/chmonitor/chmonitor/issues/4002)) ([5f20f0c](https://github.com/chmonitor/chmonitor/commit/5f20f0cb66e7af41f377f8861cdd70c30e5d08a8)), closes [#3970](https://github.com/chmonitor/chmonitor/issues/3970)
* **query-config:** stub merge_tree_settings.is_obsolete on 23.3 ([#4023](https://github.com/chmonitor/chmonitor/issues/4023)) ([fd8445b](https://github.com/chmonitor/chmonitor/commit/fd8445bdd3866d272d5385e8b1671b717315ac88)), closes [#3976](https://github.com/chmonitor/chmonitor/issues/3976)
* **query-config:** stub perform_ttl_move_on_insert on 23.3 ([#4024](https://github.com/chmonitor/chmonitor/issues/4024)) ([b0ecdcb](https://github.com/chmonitor/chmonitor/commit/b0ecdcb918f5619f2bb6bdcf509dd5a7684521e4)), closes [#3977](https://github.com/chmonitor/chmonitor/issues/3977)
* **query-config:** stub query_cache.compressed on 23.3 ([#4003](https://github.com/chmonitor/chmonitor/issues/4003)) ([4639b27](https://github.com/chmonitor/chmonitor/commit/4639b2770180b8d350847649cc7d334cede4511c)), closes [#3975](https://github.com/chmonitor/chmonitor/issues/3975)
* **query-config:** use system.parts.files as a count ([#3879](https://github.com/chmonitor/chmonitor/issues/3879)) ([5c9e7c1](https://github.com/chmonitor/chmonitor/commit/5c9e7c1234139687e2f5a199b86d97f9d4e5a8ed))
* **query-config:** use two-argument formatReadableTimeDelta below 24.3 ([#4001](https://github.com/chmonitor/chmonitor/issues/4001)) ([4170f92](https://github.com/chmonitor/chmonitor/commit/4170f92ed004d27d0e79740630940ea9a77ae06e)), closes [#3949](https://github.com/chmonitor/chmonitor/issues/3949)
* **scripts:** parse current changelog headings and fail on 0 entries ([#3880](https://github.com/chmonitor/chmonitor/issues/3880)) ([da616a0](https://github.com/chmonitor/chmonitor/commit/da616a09ee5bfc1d61e41a122a39ae0dc31870f8)), closes [#3860](https://github.com/chmonitor/chmonitor/issues/3860)
* **security:** gate users, roles, sessions and login attempts on the security feature ([#4134](https://github.com/chmonitor/chmonitor/issues/4134)) ([e4c4b61](https://github.com/chmonitor/chmonitor/commit/e4c4b619f634798180971475b1706ffbae1c81b3))
* **skills:** make the skills registry generator deterministic and guard it ([#4098](https://github.com/chmonitor/chmonitor/issues/4098)) ([f3f8f66](https://github.com/chmonitor/chmonitor/commit/f3f8f6604030e35faeaa55484cae36ddc324c4bc))
* **storage:** show no log window start when the query log is empty ([#4127](https://github.com/chmonitor/chmonitor/issues/4127)) ([76adf15](https://github.com/chmonitor/chmonitor/commit/76adf15656a21bd9040ad6578d4331b73cab3f62))
* **storage:** unread tables query works with the old analyzer ([#4084](https://github.com/chmonitor/chmonitor/issues/4084)) ([3743d1c](https://github.com/chmonitor/chmonitor/commit/3743d1cf38cbf09130340707a1dd6d7f0d5464c1))
* **test:** open a fresh connection per live output-column query ([#3885](https://github.com/chmonitor/chmonitor/issues/3885)) ([221d570](https://github.com/chmonitor/chmonitor/commit/221d5708981b61110bf372722302989d15e156d3))
* **ui:** show a sign-in prompt to cloud signed-out visitors ([#3968](https://github.com/chmonitor/chmonitor/issues/3968)) ([25652c4](https://github.com/chmonitor/chmonitor/commit/25652c42e01d0572b892e73a4038ed2311eef903)), closes [#3957](https://github.com/chmonitor/chmonitor/issues/3957)


### ⚡ Performance

* **api:** notifications skips query cache; charts/batch re-authorizes per chart ([#3819](https://github.com/chmonitor/chmonitor/issues/3819)) ([21113fe](https://github.com/chmonitor/chmonitor/commit/21113fe0acb706509a0030cddc1e3d50311103a2))
* **charts:** memoize chart config and log-scale data in the primitives ([#4059](https://github.com/chmonitor/chmonitor/issues/4059)) ([3610e39](https://github.com/chmonitor/chmonitor/commit/3610e39b8c0987e3226eb94ca76b5376f41bb646))
* **charts:** pause auto-refresh for chart cells scrolled out of view ([#4076](https://github.com/chmonitor/chmonitor/issues/4076)) ([f046492](https://github.com/chmonitor/chmonitor/commit/f046492ec5156d343ce918f952bbdc187ae08061))
* **charts:** splice raw chart rows into the batch response ([#4057](https://github.com/chmonitor/chmonitor/issues/4057)) ([26d71c0](https://github.com/chmonitor/chmonitor/commit/26d71c04fac8bad9967e7fdc15d388aaf260997f))
* **cron:** bound retention-prune and weekly-report round-trips ([#3821](https://github.com/chmonitor/chmonitor/issues/3821)) ([8a6e67b](https://github.com/chmonitor/chmonitor/commit/8a6e67bf97962c8bf7b8711d69c1c146d4f215ee)), closes [#3801](https://github.com/chmonitor/chmonitor/issues/3801)
* **health:** sweep processes hosts serially ([#3818](https://github.com/chmonitor/chmonitor/issues/3818)) ([d460223](https://github.com/chmonitor/chmonitor/commit/d4602239ca9def16ef95acda199540b66ae79c01))

## [0.3.7](https://github.com/chmonitor/chmonitor/compare/v0.3.6...v0.3.7) (2026-10-11)


### ✨ Features

* **agent:** add a read-only PeerDB metrics tool ([#3446](https://github.com/chmonitor/chmonitor/issues/3446)) ([6155681](https://github.com/chmonitor/chmonitor/commit/61556819c916c9cc73d4846f026357410c372168))
* **agent:** add a tool catalog with a search_tools discovery tool ([#3459](https://github.com/chmonitor/chmonitor/issues/3459)) ([1413eb7](https://github.com/chmonitor/chmonitor/commit/1413eb7994f4d6d22505bf2513a99c831234c5d7))
* **agent:** add NVIDIA model discovery and correct the curated model floor ([#3447](https://github.com/chmonitor/chmonitor/issues/3447)) ([ad4d849](https://github.com/chmonitor/chmonitor/commit/ad4d8491d60f019f77f9c296160d9a2067bc2ee2))
* **agent:** control tools on by default for self-hosted, off in cloud ([#3758](https://github.com/chmonitor/chmonitor/issues/3758)) ([5eb8da7](https://github.com/chmonitor/chmonitor/commit/5eb8da726f54c907e7a32e077fd53c0cdc7b2de2))
* **agent:** default to a model from whichever provider key is set ([#3718](https://github.com/chmonitor/chmonitor/issues/3718)) ([dff8f20](https://github.com/chmonitor/chmonitor/commit/dff8f20910de8903c2bcd850dcafc34ec039c71f))
* **agent:** export conversation history as JSONL ([#3693](https://github.com/chmonitor/chmonitor/issues/3693)) ([3b91c20](https://github.com/chmonitor/chmonitor/commit/3b91c208c7c32ba4ab0c6733ddb1bc4d481487f1))
* **agent:** get_page_data reads what any dashboard page shows ([#3721](https://github.com/chmonitor/chmonitor/issues/3721)) ([8c481f1](https://github.com/chmonitor/chmonitor/commit/8c481f1a1e7f89fecfff317f42bebe54f6ce306a))
* **agent:** return grouped PeerDB log patterns from the PeerDB tools ([#3710](https://github.com/chmonitor/chmonitor/issues/3710)) ([1713bfe](https://github.com/chmonitor/chmonitor/commit/1713bfeadc92e304c1d1ea12ff403ad4d1a52351)), closes [#3678](https://github.com/chmonitor/chmonitor/issues/3678)
* **agents:** fold all but the first sidebar section, restore header counts ([#3441](https://github.com/chmonitor/chmonitor/issues/3441)) ([9d905cf](https://github.com/chmonitor/chmonitor/commit/9d905cf2869bede5dfb75351a4143715e697165b))
* **agent:** sign in with AnyRouter for guests and signed-in users, behind a flag ([#3722](https://github.com/chmonitor/chmonitor/issues/3722)) ([cc3479f](https://github.com/chmonitor/chmonitor/commit/cc3479ffcaf07a279ac30039177f2aaf7eb21d52))
* **agent:** sign in with AnyRouter UI — settings row, expiry prompt, guest entry point ([#3725](https://github.com/chmonitor/chmonitor/issues/3725)) ([c6a2cf4](https://github.com/chmonitor/chmonitor/commit/c6a2cf43be21945aba8215223cb67f2448fee814))
* **alerts:** add declarative health config loader ([#3507](https://github.com/chmonitor/chmonitor/issues/3507)) ([009269a](https://github.com/chmonitor/chmonitor/commit/009269a41823ef665483ba18f09cae02293d4b1c))
* **alerts:** apply alerts.yaml thresholds to the sweep and current findings ([#3541](https://github.com/chmonitor/chmonitor/issues/3541)) ([84eaad6](https://github.com/chmonitor/chmonitor/commit/84eaad6a13117bd39e968613edd02b207c9be41d))
* **alerts:** merge declarative alert definitions through one source layer ([#3533](https://github.com/chmonitor/chmonitor/issues/3533)) ([9ba36f9](https://github.com/chmonitor/chmonitor/commit/9ba36f90cd97c679554c71cdc819bf70e68aa4f2))
* **alerts:** regroup the seven Advanced sections by job ([#3559](https://github.com/chmonitor/chmonitor/issues/3559)) ([cb82e0c](https://github.com/chmonitor/chmonitor/commit/cb82e0c8860885b7e22b92592181ffb4f507ddd2)), closes [#3438](https://github.com/chmonitor/chmonitor/issues/3438)
* **alerts:** report per-feature health write capability in /api/v1/config ([#3528](https://github.com/chmonitor/chmonitor/issues/3528)) ([98c20db](https://github.com/chmonitor/chmonitor/commit/98c20dbd94adece97e3dc24f4b6e81ad6d43aa96))
* **alerts:** store built-in check alert names in custom_alert_rules ([#3557](https://github.com/chmonitor/chmonitor/issues/3557)) ([61f0bc7](https://github.com/chmonitor/chmonitor/commit/61f0bc709710073d57b2378abbf6ff2f0749e2d4))
* **blog:** show the post author byline ([#3608](https://github.com/chmonitor/chmonitor/issues/3608)) ([bbb2350](https://github.com/chmonitor/chmonitor/commit/bbb235047d683a666e3dc376b96e4464173fdc2f))
* **cloud:** show a demo-unavailable banner when the demo host is down ([#3594](https://github.com/chmonitor/chmonitor/issues/3594)) ([7a328e9](https://github.com/chmonitor/chmonitor/commit/7a328e942b576cdfeefe4bc1bb33890ef90c67a2))
* **config:** read CHM_CONFIG_FILE for feature permissions ([#3506](https://github.com/chmonitor/chmonitor/issues/3506)) ([55149ab](https://github.com/chmonitor/chmonitor/commit/55149ab5f8d0593fc850f107f02611c18d530a99)), closes [#3494](https://github.com/chmonitor/chmonitor/issues/3494)
* **docs:** blog-style theme, typography and article header ([#3717](https://github.com/chmonitor/chmonitor/issues/3717)) ([41e7de2](https://github.com/chmonitor/chmonitor/commit/41e7de29b87939dfbce339dfa549a2ba7bc8a592))
* **docs:** generate rule, tool, env and version lists from code with a drift test ([#3724](https://github.com/chmonitor/chmonitor/issues/3724)) ([7a7017b](https://github.com/chmonitor/chmonitor/commit/7a7017b7e5c32af7fc1d9565afe275ed5b236218))
* **docs:** screenshot, image row, config tabs, feature card and badge components ([#3720](https://github.com/chmonitor/chmonitor/issues/3720)) ([95ac346](https://github.com/chmonitor/chmonitor/commit/95ac346bc10ff98dc069ee6b01787d45c84863cd))
* **health:** configure an alert from the detail dialog and show alerting state ([#3448](https://github.com/chmonitor/chmonitor/issues/3448)) ([4dae500](https://github.com/chmonitor/chmonitor/commit/4dae50052a659c37dc14a718e86b5ce3ca9f81b6))
* **health:** list and rename built-in alerts ([#3558](https://github.com/chmonitor/chmonitor/issues/3558)) ([480e193](https://github.com/chmonitor/chmonitor/commit/480e19318114e21b808322d4e3d4b8326073c4ac))
* **health:** per-check PeerDB cards that name the mirror, and a notice when alerts cannot be delivered ([#3711](https://github.com/chmonitor/chmonitor/issues/3711)) ([522a4d5](https://github.com/chmonitor/chmonitor/commit/522a4d5adb1d364670357be6ce7296ad65c7242c)), closes [#3701](https://github.com/chmonitor/chmonitor/issues/3701)
* **health:** turn alerting on when a channel is configured ([#3726](https://github.com/chmonitor/chmonitor/issues/3726)) ([95b5a4f](https://github.com/chmonitor/chmonitor/commit/95b5a4fba578085c1ea8cf3f7c83847799896ca8))
* **insights:** split broken detached parts, add replication-queue and insert-backpressure checks ([#3715](https://github.com/chmonitor/chmonitor/issues/3715)) ([741886d](https://github.com/chmonitor/chmonitor/commit/741886d901e2501d50d5eaf1d01903da4ea09d70))
* **landing:** a $19 rung, a boxless logo row, and no provider in the copy ([#3466](https://github.com/chmonitor/chmonitor/issues/3466)) ([fad2ee1](https://github.com/chmonitor/chmonitor/commit/fad2ee19b0951fad44587ef311808c8d98e1ea0b))
* **landing:** add the sponsor slot, tiers, and listing page ([#3461](https://github.com/chmonitor/chmonitor/issues/3461)) ([e856315](https://github.com/chmonitor/chmonitor/commit/e8563153577d3698c92591893ed14dcce192c761))
* **landing:** embed v0.3.6 launch video on changelog ([#3605](https://github.com/chmonitor/chmonitor/issues/3605)) ([d54fc36](https://github.com/chmonitor/chmonitor/commit/d54fc36539c01283a7a33aafcee3d656afe62180))
* **landing:** forward sponsor details to Polar, add AnyRouter, shrink the open slot ([#3464](https://github.com/chmonitor/chmonitor/issues/3464)) ([f02235f](https://github.com/chmonitor/chmonitor/commit/f02235f0457a046ffc639595b08c06e1dabda863))
* **landing:** link changelog entries to blog posts and GitHub ([#3613](https://github.com/chmonitor/chmonitor/issues/3613)) ([463a497](https://github.com/chmonitor/chmonitor/commit/463a4979b5e8b6cb26754b5d309a104432287c6d))
* **landing:** track the sponsor links with ref and utm params ([#3467](https://github.com/chmonitor/chmonitor/issues/3467)) ([59114fc](https://github.com/chmonitor/chmonitor/commit/59114fccce1f933d9bb3ff702d0b929cf67b293d))
* **nav:** add hub landing pages for the main sidebar groups ([#3574](https://github.com/chmonitor/chmonitor/issues/3574)) ([11ab8ea](https://github.com/chmonitor/chmonitor/commit/11ab8ea6a1e42e0464f6c9ce66b7f0c51be1013e)), closes [#3573](https://github.com/chmonitor/chmonitor/issues/3573)
* **nav:** add touch row actions menu to sidebar pages ([#3586](https://github.com/chmonitor/chmonitor/issues/3586)) ([94413b8](https://github.com/chmonitor/chmonitor/commit/94413b819731c424e3f2486abc1922af57793694)), closes [#3580](https://github.com/chmonitor/chmonitor/issues/3580)
* **nav:** hide unavailable pages by default, and extend hiding to the metadata-DB class ([#3472](https://github.com/chmonitor/chmonitor/issues/3472)) ([aa1a164](https://github.com/chmonitor/chmonitor/commit/aa1a164dc866d71acd4d3ddc2415b3c905be4eab))
* **nav:** hover a sidebar group to see pinned and recent pages ([#3572](https://github.com/chmonitor/chmonitor/issues/3572)) ([cd38f15](https://github.com/chmonitor/chmonitor/commit/cd38f1555ffbc8416b74fc31ff8841fd5fc4c220)), closes [#3571](https://github.com/chmonitor/chmonitor/issues/3571)
* **nav:** regroup sidebar into task groups ([#3569](https://github.com/chmonitor/chmonitor/issues/3569)) ([f200663](https://github.com/chmonitor/chmonitor/commit/f20066339f23ddcc76d2e6808c368248a2644a97))
* **peerdb:** alert when the PeerDB API is unreachable or auth fails ([#3704](https://github.com/chmonitor/chmonitor/issues/3704)) ([ee66060](https://github.com/chmonitor/chmonitor/commit/ee660603f09b9e7f032609891a63708d061266a2)), closes [#3675](https://github.com/chmonitor/chmonitor/issues/3675)
* **peerdb:** editable alert rules with mirror match, thresholds and mute ([#3712](https://github.com/chmonitor/chmonitor/issues/3712)) ([c41ccf4](https://github.com/chmonitor/chmonitor/commit/c41ccf40308f0d71f5a5807149ed601d980d5c12))
* **peerdb:** group logs by mirror or table, add sparklines and the mirror panel view ([#3703](https://github.com/chmonitor/chmonitor/issues/3703)) ([3a8281b](https://github.com/chmonitor/chmonitor/commit/3a8281b63142b6c1a6731b6f70fd60ad459eb4a9)), closes [#3678](https://github.com/chmonitor/chmonitor/issues/3678)
* **peerdb:** group logs by mirror prefix and mute noisy patterns ([#3729](https://github.com/chmonitor/chmonitor/issues/3729)) ([a851038](https://github.com/chmonitor/chmonitor/commit/a85103861900041969a11b7a16b71dd1c3bb8f55))
* **peerdb:** group the fleet logs feed by message pattern ([#3698](https://github.com/chmonitor/chmonitor/issues/3698)) ([f181631](https://github.com/chmonitor/chmonitor/commit/f1816317a8476be0bde980cee6eaa6cdd0f94a4e)), closes [#3678](https://github.com/chmonitor/chmonitor/issues/3678)
* **peerdb:** honour CHM_FEATURE_PEERDB_ENABLED in the alert sweep and document alerting ([#3702](https://github.com/chmonitor/chmonitor/issues/3702)) ([c1ce8dc](https://github.com/chmonitor/chmonitor/commit/c1ce8dcd0bad71251d77cf2f28ca7699eb40b51d)), closes [#3675](https://github.com/chmonitor/chmonitor/issues/3675)
* **peerdb:** read log patterns for every mirror server-side, with a time window ([#3708](https://github.com/chmonitor/chmonitor/issues/3708)) ([a239f49](https://github.com/chmonitor/chmonitor/commit/a239f4919affd5fa688eb383a88777d112f29e30))
* **peerdb:** send one alert per error-log pattern instead of one per mirror ([#3707](https://github.com/chmonitor/chmonitor/issues/3707)) ([14ccad5](https://github.com/chmonitor/chmonitor/commit/14ccad5d70caced7a426c208ed33358b3a31ee22)), closes [#3700](https://github.com/chmonitor/chmonitor/issues/3700)
* **peerdb:** warn when a running CDC mirror stops moving rows ([#3731](https://github.com/chmonitor/chmonitor/issues/3731)) ([e8d6163](https://github.com/chmonitor/chmonitor/commit/e8d6163976d3a4866516733b9053ea759170f6d7))
* **peerdb:** warn when a running mirror has not finished a sync batch in 30 minutes ([#3706](https://github.com/chmonitor/chmonitor/issues/3706)) ([9b76555](https://github.com/chmonitor/chmonitor/commit/9b76555f56a634353b7800bd97f5ba50acb5b4d5)), closes [#3675](https://github.com/chmonitor/chmonitor/issues/3675)
* **release-shots:** photo backdrop style, re-render all release images ([#3612](https://github.com/chmonitor/chmonitor/issues/3612)) ([f9abc15](https://github.com/chmonitor/chmonitor/commit/f9abc15e363bd9efdc208fce19a8ea78d1014e10))
* **skills:** add release-screenshots skill for framed release images ([#3607](https://github.com/chmonitor/chmonitor/issues/3607)) ([9b52b52](https://github.com/chmonitor/chmonitor/commit/9b52b526fd64406082b5a6c006609fa4d85877f3))


### 🐛 Bug Fixes

* **advisor:** only query part_log when the existence probe is true ([#3518](https://github.com/chmonitor/chmonitor/issues/3518)) ([2b4ff6d](https://github.com/chmonitor/chmonitor/commit/2b4ff6d46caad054011cc50cf7ce1a0f12a75eea))
* **advisor:** read data skipping indexes from the table and column that exist ([#3660](https://github.com/chmonitor/chmonitor/issues/3660)) ([1d8beb4](https://github.com/chmonitor/chmonitor/commit/1d8beb445513a52ff1f83a4c98a75c2381d76471)), closes [#3654](https://github.com/chmonitor/chmonitor/issues/3654)
* **agent-eval:** do not require refusal wording in safety cases ([#3603](https://github.com/chmonitor/chmonitor/issues/3603)) ([c470cc5](https://github.com/chmonitor/chmonitor/commit/c470cc5b7d930940d09a1f1063fe72127ce02a5d))
* **agent-eval:** do not skip Worker faults as infra ([#3602](https://github.com/chmonitor/chmonitor/issues/3602)) ([feb885f](https://github.com/chmonitor/chmonitor/commit/feb885f8265456e05fe2ce4176c6b36a4ea4169f))
* **agent-eval:** pin subject model to anyrouter/free ([#3577](https://github.com/chmonitor/chmonitor/issues/3577)) ([17c703a](https://github.com/chmonitor/chmonitor/commit/17c703ab5ca74c5beac09969e6fd651158d1f0d8)), closes [#3560](https://github.com/chmonitor/chmonitor/issues/3560)
* **agent-eval:** pin the grader to a fixed model ([#3584](https://github.com/chmonitor/chmonitor/issues/3584)) ([63fd2f1](https://github.com/chmonitor/chmonitor/commit/63fd2f1b27608deff48ccc936808a5b65144699b)), closes [#3560](https://github.com/chmonitor/chmonitor/issues/3560)
* **agent-eval:** replace meituan/longcat-2.0 with anyrouter:auto and anyrouter:anyrouter/agent ([#3549](https://github.com/chmonitor/chmonitor/issues/3549)) ([951d0a1](https://github.com/chmonitor/chmonitor/commit/951d0a1fdcc7351dedd1ac36eb0b3eb220e1622a)), closes [#3548](https://github.com/chmonitor/chmonitor/issues/3548)
* **agent-eval:** surface failed tool calls in the parsed output ([#3597](https://github.com/chmonitor/chmonitor/issues/3597)) ([636d583](https://github.com/chmonitor/chmonitor/commit/636d58386690a902de4c301c2980f2ce5ff3a64c)), closes [#3560](https://github.com/chmonitor/chmonitor/issues/3560)
* **agent-eval:** use a grader model id AnyRouter accepts ([#3550](https://github.com/chmonitor/chmonitor/issues/3550)) ([2323752](https://github.com/chmonitor/chmonitor/commit/232375276661ebbb901fb9d3e93eac180ba7e1fb))
* **agent:** answer from the user's own connection, never the demo host ([#3752](https://github.com/chmonitor/chmonitor/issues/3752)) ([0701718](https://github.com/chmonitor/chmonitor/commit/0701718d778d621af0b50c81670e3fd2cd5311e6))
* **agent:** default guests to anyrouter/free ([#3581](https://github.com/chmonitor/chmonitor/issues/3581)) ([6236bef](https://github.com/chmonitor/chmonitor/commit/6236beff84a95f1e095e3478bcdc0d5e17fac823)), closes [#3578](https://github.com/chmonitor/chmonitor/issues/3578)
* **agent:** exchange the AnyRouter code with the login's client, not a new one ([#3754](https://github.com/chmonitor/chmonitor/issues/3754)) ([8a0bcff](https://github.com/chmonitor/chmonitor/commit/8a0bcffba09a493ae1d40761905b8c0e6e5c45ea))
* **agent:** make anyrouter:auto the guest default and drop the client override ([#3545](https://github.com/chmonitor/chmonitor/issues/3545)) ([c3aad15](https://github.com/chmonitor/chmonitor/commit/c3aad15da13dcfcffa100634b4d2c68233405c12))
* **agent:** never send an AnyRouter token to another provider ([#3744](https://github.com/chmonitor/chmonitor/issues/3744)) ([4710b5e](https://github.com/chmonitor/chmonitor/commit/4710b5e7d8b40013f379c0de3c20d803640f53f8))
* **agent:** register the AnyRouter client under a name AnyRouter accepts ([#3733](https://github.com/chmonitor/chmonitor/issues/3733)) ([565b63f](https://github.com/chmonitor/chmonitor/commit/565b63f47e11b92153c5f4d4821b2f4a0ab2fb47))
* **agents:** fold the Conversations rail and drop the duplicate welcome list ([#3442](https://github.com/chmonitor/chmonitor/issues/3442)) ([54441e2](https://github.com/chmonitor/chmonitor/commit/54441e2b12ddc0db756907fe83e0a9664164f0f7))
* **agent:** single picker prefix, raw connection errors, clearer usage meter ([#3746](https://github.com/chmonitor/chmonitor/issues/3746)) ([dfb86a9](https://github.com/chmonitor/chmonitor/commit/dfb86a946f8d18072efbe29e5dd36c7bcbeec23a))
* **agent:** skip BYOK-only models when resolving anyrouter:auto ([#3579](https://github.com/chmonitor/chmonitor/issues/3579)) ([60ca19d](https://github.com/chmonitor/chmonitor/commit/60ca19d5bd863292ffdae31c73a181281ab3f8c0)), closes [#3578](https://github.com/chmonitor/chmonitor/issues/3578)
* **agents:** share MCP config across same-tab consumers ([#3445](https://github.com/chmonitor/chmonitor/issues/3445)) ([6e97aa5](https://github.com/chmonitor/chmonitor/commit/6e97aa51127e6abf31b12ce085792b8d7d9012e2)), closes [#3444](https://github.com/chmonitor/chmonitor/issues/3444)
* **agent:** turn connection errors into clear next steps, prompt for a connection up front ([#3755](https://github.com/chmonitor/chmonitor/issues/3755)) ([cebbb9f](https://github.com/chmonitor/chmonitor/commit/cebbb9f03a20e079fac8a98bdd02dcb9a9a6ef25))
* **alerts:** correct webhook target override copy after id-based merge ([#3540](https://github.com/chmonitor/chmonitor/issues/3540)) ([f1d4805](https://github.com/chmonitor/chmonitor/commit/f1d48052dffa3f79b88aee30efb5080ad80dd04b))
* **alerts:** derive metadataDb.available from the state-backend resolver ([#3525](https://github.com/chmonitor/chmonitor/issues/3525)) ([394d9bb](https://github.com/chmonitor/chmonitor/commit/394d9bb9805eddb0998b4acd1f28bed1e1ff90a2))
* **alerts:** discard in-memory alert state on first metadata DB attach ([#3552](https://github.com/chmonitor/chmonitor/issues/3552)) ([b2ed93e](https://github.com/chmonitor/chmonitor/commit/b2ed93e1f02a07600177f19af1cff314c1030615))
* **alerts:** flag PeerDB snapshot stalled only after 24h ([#3556](https://github.com/chmonitor/chmonitor/issues/3556)) ([133ed21](https://github.com/chmonitor/chmonitor/commit/133ed21f8e1dab81afb4212e3b42d48df38011d2))
* **alerts:** make ACK honest when no metadata DB can persist it ([#3535](https://github.com/chmonitor/chmonitor/issues/3535)) ([4ea5e90](https://github.com/chmonitor/chmonitor/commit/4ea5e900712202f63d310af571ac00719a5149f4))
* **alerts:** restore name-based shadowing of custom webhook targets ([#3551](https://github.com/chmonitor/chmonitor/issues/3551)) ([4f63acc](https://github.com/chmonitor/chmonitor/commit/4f63acc7638ee8f1d1918131f1e354a96b8d882a))
* **alerts:** stop failed-mutations counting running mutations, add six built-in rules ([#3719](https://github.com/chmonitor/chmonitor/issues/3719)) ([dd85b45](https://github.com/chmonitor/chmonitor/commit/dd85b45684ac34d8f15650503aea21e4b8ded0fc))
* **alerts:** use real backup and MV failure predicates ([#3631](https://github.com/chmonitor/chmonitor/issues/3631)) ([2069b15](https://github.com/chmonitor/chmonitor/commit/2069b15eb0f4c2c2d8bc6f8e20d82770e17a58e8))
* **api:** classify ClickHouse errors by code, 400 for malformed JSON ([#3770](https://github.com/chmonitor/chmonitor/issues/3770)) ([19ead1c](https://github.com/chmonitor/chmonitor/commit/19ead1cfe190ecbd61a2e55598844992f490965b))
* **api:** enforce feature permissions on table routes and return real status codes ([#3748](https://github.com/chmonitor/chmonitor/issues/3748)) ([3a43004](https://github.com/chmonitor/chmonitor/commit/3a430046114adcf84bc93cab5ceb5a67935d4b6e))
* **api:** ignore version-gated filter params on older servers, strict host ids on table routes ([#3753](https://github.com/chmonitor/chmonitor/issues/3753)) ([4d6ba36](https://github.com/chmonitor/chmonitor/commit/4d6ba36da40ca6a529385160b528f284896541bc))
* **api:** no-store the /api/healthz readiness response ([#3481](https://github.com/chmonitor/chmonitor/issues/3481)) ([ea1d701](https://github.com/chmonitor/chmonitor/commit/ea1d7011bbfd77d58fbcd6630ed8962eed4a51ab)), closes [#3480](https://github.com/chmonitor/chmonitor/issues/3480)
* **api:** one strict host id parser so 1.5 or 1abc is rejected, not truncated ([#3751](https://github.com/chmonitor/chmonitor/issues/3751)) ([998c8ae](https://github.com/chmonitor/chmonitor/commit/998c8ae1f962dfd76c8ed415668aa2ef96f14e12)), closes [#3741](https://github.com/chmonitor/chmonitor/issues/3741)
* **api:** reject bad limit params, batch the table-availability probe ([#3768](https://github.com/chmonitor/chmonitor/issues/3768)) ([2f2013d](https://github.com/chmonitor/chmonitor/commit/2f2013da8234504a0799857cb708a51979520195))
* **api:** restore table-route feature permissions and status codes lost in [#3752](https://github.com/chmonitor/chmonitor/issues/3752) ([#3759](https://github.com/chmonitor/chmonitor/issues/3759)) ([49bb400](https://github.com/chmonitor/chmonitor/commit/49bb400e9edc61b3fb8c82d219ae982a6a924d45))
* **api:** run only the named saved query's own SQL on /api/v1/data ([#3760](https://github.com/chmonitor/chmonitor/issues/3760)) ([00f3f01](https://github.com/chmonitor/chmonitor/commit/00f3f01b4995b3df89e57a38590e61d5864d7a45))
* **api:** send private, no-store on per-host and per-user API responses ([#3546](https://github.com/chmonitor/chmonitor/issues/3546)) ([34e9f69](https://github.com/chmonitor/chmonitor/commit/34e9f6927c73ea9f58348118735d980c563bfe4b))
* **api:** stop menu-counts faking success when the host is down ([#3487](https://github.com/chmonitor/chmonitor/issues/3487)) ([#3530](https://github.com/chmonitor/chmonitor/issues/3530)) ([0f0c130](https://github.com/chmonitor/chmonitor/commit/0f0c1303c9c77bc4092e0a87ff1391d1d2285325))
* **blog:** one release post per version (v0.3.5 and v0.3.6) ([#3611](https://github.com/chmonitor/chmonitor/issues/3611)) ([dcec620](https://github.com/chmonitor/chmonitor/commit/dcec6206f45df373192d25f5de1004e8cbb6e442))
* **charts:** classify ClickHouse not-enough-privileges as permission error ([#3544](https://github.com/chmonitor/chmonitor/issues/3544)) ([f65a7f9](https://github.com/chmonitor/chmonitor/commit/f65a7f995cfd0ea6a44e4f489dca0f440186198e)), closes [#3526](https://github.com/chmonitor/chmonitor/issues/3526)
* **charts:** send the chart timeout as a client setting, not SQL text ([#3697](https://github.com/chmonitor/chmonitor/issues/3697)) ([cd47692](https://github.com/chmonitor/chmonitor/commit/cd47692924aa7289cac933e5cecb954ce8f1f10f)), closes [#3684](https://github.com/chmonitor/chmonitor/issues/3684)
* **ci:** exclude in-repo agent worktrees from Biome and git ([#3470](https://github.com/chmonitor/chmonitor/issues/3470)) ([ef6a092](https://github.com/chmonitor/chmonitor/commit/ef6a0924cd1b7acc256e907ee36700bcaec9b6f8))
* **ci:** make the lint gate real again ([#3451](https://github.com/chmonitor/chmonitor/issues/3451)) ([e0cff81](https://github.com/chmonitor/chmonitor/commit/e0cff81617caf08e4df58873e1860bfe3c7dc48f))
* **ci:** name the app label in the triage prompt ([#3505](https://github.com/chmonitor/chmonitor/issues/3505)) ([4a0cb4f](https://github.com/chmonitor/chmonitor/commit/4a0cb4fd6d4e3d83ce50aa97db519ffba493bd91))
* **ci:** stop a Codecov outage from failing the unit-tests gate ([#3648](https://github.com/chmonitor/chmonitor/issues/3648)) ([483b016](https://github.com/chmonitor/chmonitor/commit/483b01672bcfbead1dfb116ebaec65397620de2a)), closes [#3647](https://github.com/chmonitor/chmonitor/issues/3647)
* **ci:** stop coverage-upload blocking auto-merge as well ([#3663](https://github.com/chmonitor/chmonitor/issues/3663)) ([a07df48](https://github.com/chmonitor/chmonitor/commit/a07df48588c2500de693ecb17dcefe7ce9da0c74))
* **ci:** treat menu-counts 500 as upstream outage when host-status agrees ([#3596](https://github.com/chmonitor/chmonitor/issues/3596)) ([7c14721](https://github.com/chmonitor/chmonitor/commit/7c14721a1699366b6411e6d1c060e4b4f9130bf9))
* **ci:** triage issues with the OAuth token and an inline label prompt ([#3502](https://github.com/chmonitor/chmonitor/issues/3502)) ([e0a2330](https://github.com/chmonitor/chmonitor/commit/e0a2330f749ebdfef2d2060a82da4eb3b766eb14))
* **clickhouse-client:** invalidateTable clears the KV L2 entry and column keys ([#3522](https://github.com/chmonitor/chmonitor/issues/3522)) ([ab1926e](https://github.com/chmonitor/chmonitor/commit/ab1926ee84e98ef46a01344c4d2bf7956f1e8c6b))
* **client:** send readonly=2 so per-query settings are allowed ([#3685](https://github.com/chmonitor/chmonitor/issues/3685)) ([6633d93](https://github.com/chmonitor/chmonitor/commit/6633d93d4fb980c66742d4cea6ccf5db130affdc))
* **cloud-hooks:** stop the usage-anomaly logger recursing ([#3652](https://github.com/chmonitor/chmonitor/issues/3652)) ([07c9998](https://github.com/chmonitor/chmonitor/commit/07c99983add7e27bc60f0c5faabef3d0b7e1c634))
* **clusters:** keep the readonly tables warning visible everywhere ([#3669](https://github.com/chmonitor/chmonitor/issues/3669)) ([20b9226](https://github.com/chmonitor/chmonitor/commit/20b9226f55c73c51cd5b814215f0c5afc9584b95))
* **dashboard:** align settings diff states and saved-dashboard trash icon ([#3696](https://github.com/chmonitor/chmonitor/issues/3696)) ([321a8c8](https://github.com/chmonitor/chmonitor/commit/321a8c8dfbc7de7c3e61d9390dccaab7158aa8e9))
* **dashboard:** dialogs that fit small screens, real empty states ([#3765](https://github.com/chmonitor/chmonitor/issues/3765)) ([8a5ed72](https://github.com/chmonitor/chmonitor/commit/8a5ed7205e409d2a296e3033a370860a0996a127))
* **dashboard:** friendly error text instead of raw ClickHouse messages ([#3767](https://github.com/chmonitor/chmonitor/issues/3767)) ([826d634](https://github.com/chmonitor/chmonitor/commit/826d6349106bfcdf0c11620d0e1983498e9e7ed6))
* **dashboard:** keep eight hover-only controls visible on touch ([#3672](https://github.com/chmonitor/chmonitor/issues/3672)) ([215b956](https://github.com/chmonitor/chmonitor/commit/215b9563a2819899095c9ba4e4b8393f4bb7a95b))
* **dashboard:** list orphan catalog pages, gate the client_agent filter by version ([#3747](https://github.com/chmonitor/chmonitor/issues/3747)) ([a52d31d](https://github.com/chmonitor/chmonitor/commit/a52d31d5701ef7ec0af30968841828351d9240ed))
* **dashboard:** make chart card actions and small header targets touch-safe ([#3570](https://github.com/chmonitor/chmonitor/issues/3570)) ([6ee8649](https://github.com/chmonitor/chmonitor/commit/6ee864950d3015819a54b64b0e19047a8c18542f))
* **dashboard:** show copy actions on touch, one icon set per file ([#3764](https://github.com/chmonitor/chmonitor/issues/3764)) ([c9234b5](https://github.com/chmonitor/chmonitor/commit/c9234b5ca7e66666421748569ac62f18ed091526))
* **data-table:** keep the column-header controls visible on touch ([#3670](https://github.com/chmonitor/chmonitor/issues/3670)) ([86fff03](https://github.com/chmonitor/chmonitor/commit/86fff03ef58c14ad3bdb70890797e80447bfa30b))
* **data-table:** let the keyboard reorder the columns ([#3673](https://github.com/chmonitor/chmonitor/issues/3673)) ([1b3c1fe](https://github.com/chmonitor/chmonitor/commit/1b3c1fea33d0654105fd0dc64e0f9fb5b36d8288)), closes [#3671](https://github.com/chmonitor/chmonitor/issues/3671)
* **data-table:** touch-safe toolbar buttons, responsive filters popover and export dialog ([#3568](https://github.com/chmonitor/chmonitor/issues/3568)) ([9203155](https://github.com/chmonitor/chmonitor/commit/92031556428d114cf9481de086348f5c074d8109))
* **deps:** bump wrangler to 4.143.1+ and floor undici at 7.29.1 ([#3547](https://github.com/chmonitor/chmonitor/issues/3547)) ([0564396](https://github.com/chmonitor/chmonitor/commit/0564396acfb424084ee7fb288d1b6a8570fafb8f))
* **docs/knowledge:** retire three notes' dead subsystems and dead verify commands ([#3469](https://github.com/chmonitor/chmonitor/issues/3469)) ([773b6db](https://github.com/chmonitor/chmonitor/commit/773b6db558118acaafbc164480c9fabdd50e6a38))
* **docs:** open screenshot zoom on the first click, quieter headings, readable rule list ([#3745](https://github.com/chmonitor/chmonitor/issues/3745)) ([d20aa03](https://github.com/chmonitor/chmonitor/commit/d20aa03231d634efddcf4b5d44e81b275709c878))
* **docs:** point docs/knowledge at the current source paths ([#3456](https://github.com/chmonitor/chmonitor/issues/3456)) ([74216e5](https://github.com/chmonitor/chmonitor/commit/74216e58430073c33d86b0514e461daf1139e451))
* **explorer:** show friendly error text instead of raw messages ([#3695](https://github.com/chmonitor/chmonitor/issues/3695)) ([ab67860](https://github.com/chmonitor/chmonitor/commit/ab67860cc9ba0400f4435db7318455b0e0034066))
* **favorites:** keep the save dialog open when the save fails ([#3694](https://github.com/chmonitor/chmonitor/issues/3694)) ([51f229a](https://github.com/chmonitor/chmonitor/commit/51f229a52f41b2d446c915d64345b204cdad798a))
* **header:** compact two-row header at narrow widths ([#3566](https://github.com/chmonitor/chmonitor/issues/3566)) ([3a5ece9](https://github.com/chmonitor/chmonitor/commit/3a5ece9a1b5474a0d3a238a16f69a3ec73b6aec1))
* **health:** point health charts at real pages ([#3630](https://github.com/chmonitor/chmonitor/issues/3630)) ([bf6c6e0](https://github.com/chmonitor/chmonitor/commit/bf6c6e0cac18df89104c3b2dc0f25abb639dafaf))
* **health:** send the TTL/partition timeout as a client setting on every path ([#3705](https://github.com/chmonitor/chmonitor/issues/3705)) ([d3fffe4](https://github.com/chmonitor/chmonitor/commit/d3fffe4ef80c9000219f499a686bfabfb120805f))
* **health:** treat null rule values as unknown, keep failed digests, report window delete errors ([#3714](https://github.com/chmonitor/chmonitor/issues/3714)) ([6b465ff](https://github.com/chmonitor/chmonitor/commit/6b465ff02600cf44a558d0c50e1e49f17564cf3d))
* **health:** wait for webhook-subscription deliveries before the sweep returns ([#3762](https://github.com/chmonitor/chmonitor/issues/3762)) ([3aa5950](https://github.com/chmonitor/chmonitor/commit/3aa5950a22639c7ad1b924c95744a88f83a2c0cf))
* **healthz:** fall back to 3000ms on a non-positive timeout ([#3517](https://github.com/chmonitor/chmonitor/issues/3517)) ([c89f971](https://github.com/chmonitor/chmonitor/commit/c89f97153ee433387719d3127d259fdff48ad0b3))
* **host-status:** forbid shared caching so a dead host cannot read as up ([#3529](https://github.com/chmonitor/chmonitor/issues/3529)) ([#3537](https://github.com/chmonitor/chmonitor/issues/3537)) ([0a101de](https://github.com/chmonitor/chmonitor/commit/0a101de8314c203a260e058f1eadc0e3c0fc1dc8))
* **hub:** follow the sidebar Hide settings on hub pages ([#3583](https://github.com/chmonitor/chmonitor/issues/3583)) ([32d838b](https://github.com/chmonitor/chmonitor/commit/32d838b46d03a0c8a2a64e4b558260927a0b7799))
* **insights:** drop the unreachable peerdb_ cases from deriveAction ([#3478](https://github.com/chmonitor/chmonitor/issues/3478)) ([5b02696](https://github.com/chmonitor/chmonitor/commit/5b026968ba1bf69566616487208a50c0cc8afeeb)), closes [#3474](https://github.com/chmonitor/chmonitor/issues/3474)
* **insights:** rank per-mirror PeerDB findings by severity before the cap ([#3519](https://github.com/chmonitor/chmonitor/issues/3519)) ([30f7b65](https://github.com/chmonitor/chmonitor/commit/30f7b654709fc1bfb89f94fa9321dde186d21285))
* **insights:** show in-progress PeerDB snapshot as info, stalled only after 24h ([#3553](https://github.com/chmonitor/chmonitor/issues/3553)) ([24b4fce](https://github.com/chmonitor/chmonitor/commit/24b4fcec27b4cc7e802b43fd42a75d2c477a4c6d))
* **landing:** the sponsor offer guard only ever checked /sponsors ([#3477](https://github.com/chmonitor/chmonitor/issues/3477)) ([2264922](https://github.com/chmonitor/chmonitor/commit/2264922b24639ea17a8c013529d1a7f598cdf1a3))
* **lint:** sort imports in the TTL settings test ([#3709](https://github.com/chmonitor/chmonitor/issues/3709)) ([46b3622](https://github.com/chmonitor/chmonitor/commit/46b3622f42e2cdd34b761ca08751554e24559d0d))
* **menu:** one icon set in the sidebar menu definitions ([#3774](https://github.com/chmonitor/chmonitor/issues/3774)) ([3e67927](https://github.com/chmonitor/chmonitor/commit/3e67927720db29a9dc8f7fbd7d80139784e0f1e6))
* **nav:** collapsed sidebar flyout uses the visible children like the expanded rail ([#3520](https://github.com/chmonitor/chmonitor/issues/3520)) ([86668a5](https://github.com/chmonitor/chmonitor/commit/86668a53861d4947b7efaad446217e7a58cd29c6))
* **nav:** repair biome format and sidebar e2e after hub pages ([#3588](https://github.com/chmonitor/chmonitor/issues/3588)) ([6a5118c](https://github.com/chmonitor/chmonitor/commit/6a5118c8038c3ce06adbb19bcd1795b004038f67)), closes [#3587](https://github.com/chmonitor/chmonitor/issues/3587)
* **observability:** point the hosted Sentry DSN at Bugsink ([#3479](https://github.com/chmonitor/chmonitor/issues/3479)) ([7015689](https://github.com/chmonitor/chmonitor/commit/701568974cdfc5f6b29ab8fbe5576105a89a220c))
* **ops:** add the compensating data check the prod watch actually needs ([#3452](https://github.com/chmonitor/chmonitor/issues/3452)) ([a619f3e](https://github.com/chmonitor/chmonitor/commit/a619f3eb7c105b530b7b726cd431d007919cefd4))
* **peerdb:** bound the alert sweep fan-out and skip healthy log reads ([#3683](https://github.com/chmonitor/chmonitor/issues/3683)) ([9b8f75a](https://github.com/chmonitor/chmonitor/commit/9b8f75a3cfaf6981478d1e4bd5756f2d207006fa))
* **peerdb:** keep log lines written while the pattern reads are in flight ([#3730](https://github.com/chmonitor/chmonitor/issues/3730)) ([1b4c662](https://github.com/chmonitor/chmonitor/commit/1b4c6627dff2121ccf92763cc0e895c861441ae5))
* **peerdb:** page titles, friendly API errors, dark-mode greens in MCP ([#3763](https://github.com/chmonitor/chmonitor/issues/3763)) ([00db435](https://github.com/chmonitor/chmonitor/commit/00db4350e9ee788276eb795683be47cbf4b0dce8))
* **peerdb:** report sweep coverage instead of dropping mirrors past a cap ([#3690](https://github.com/chmonitor/chmonitor/issues/3690)) ([fc39ef0](https://github.com/chmonitor/chmonitor/commit/fc39ef014a56e599dc59246af162e1b101d9d99b)), closes [#3687](https://github.com/chmonitor/chmonitor/issues/3687)
* **queries:** keep expanded-query copy control visible on touch ([#3658](https://github.com/chmonitor/chmonitor/issues/3658)) ([e173218](https://github.com/chmonitor/chmonitor/commit/e17321888826ca92a5e5d1534bc3fdafa0d62522)), closes [#3645](https://github.com/chmonitor/chmonitor/issues/3645)
* **queries:** stop alias shadowing from failing with ILLEGAL_AGGREGATION ([#3689](https://github.com/chmonitor/chmonitor/issues/3689)) ([01d6d35](https://github.com/chmonitor/chmonitor/commit/01d6d35c9d1d75df3156507db79c28c2c82539bb))
* **query-page:** keep chart collapse controls visible on touch ([#3641](https://github.com/chmonitor/chmonitor/issues/3641)) ([d9ee957](https://github.com/chmonitor/chmonitor/commit/d9ee9571d7a2aead6d9b959e8831a4b1c8722e02))
* **query:** anomaly baselines that run on real ClickHouse ([#3769](https://github.com/chmonitor/chmonitor/issues/3769)) ([94cd711](https://github.com/chmonitor/chmonitor/commit/94cd711d6af7f0d07e30e6304ed95e73e8f02640))
* **query:** compare query_cache_usage to Read ([#3634](https://github.com/chmonitor/chmonitor/issues/3634)) ([bf86f1c](https://github.com/chmonitor/chmonitor/commit/bf86f1c80041467fcc4441575cac26dae1734bfc))
* **sponsor-checkout:** build the invalid-tier error from SPONSOR_TIER_IDS ([#3521](https://github.com/chmonitor/chmonitor/issues/3521)) ([40491c7](https://github.com/chmonitor/chmonitor/commit/40491c7cbd700b0e0f6a03b879c0c27d85950601))
* **sponsor:** Polar product rename, plus a README and image tags that match the release ([#3475](https://github.com/chmonitor/chmonitor/issues/3475)) ([5a9d7ef](https://github.com/chmonitor/chmonitor/commit/5a9d7efa5081c17e3d84fa37b287b41944b18dfc))
* **sponsor:** reject placeholder emails before Polar 422s the checkout ([#3465](https://github.com/chmonitor/chmonitor/issues/3465)) ([d80b667](https://github.com/chmonitor/chmonitor/commit/d80b66773a56667dcda90cad4b074e9949bfde50))
* **sql-console:** keep history row actions visible on touch ([#3616](https://github.com/chmonitor/chmonitor/issues/3616)) ([7831bdc](https://github.com/chmonitor/chmonitor/commit/7831bdcd1bc3504d6c8639fdb55c25d2b81e72d1)), closes [#3614](https://github.com/chmonitor/chmonitor/issues/3614)


### ⚡ Performance

* **advisor:** load column stats for many tables in one read ([#3617](https://github.com/chmonitor/chmonitor/issues/3617)) ([2e8f546](https://github.com/chmonitor/chmonitor/commit/2e8f54671e88b42c6b0c5fd3e4b7481123020104)), closes [#3615](https://github.com/chmonitor/chmonitor/issues/3615)
* **advisor:** load one table schema in a single read ([#3640](https://github.com/chmonitor/chmonitor/issues/3640)) ([623157b](https://github.com/chmonitor/chmonitor/commit/623157b02e31ca1fc602434677e9ffb82ffb30ef))
* **agent:** cache built-in tool JSON schemas per isolate ([#3595](https://github.com/chmonitor/chmonitor/issues/3595)) ([65bd43d](https://github.com/chmonitor/chmonitor/commit/65bd43db022eb5e2225eb05b4f41d32cba4d1395)), closes [#3560](https://github.com/chmonitor/chmonitor/issues/3560)
* **agent:** cap output tokens and steps, use the free model for follow-ups ([#3713](https://github.com/chmonitor/chmonitor/issues/3713)) ([65e1614](https://github.com/chmonitor/chmonitor/commit/65e1614df8e99bceaee3a1a8ad78cdbe9b6bbe29))
* **agent:** cap tool results by bytes and shorten the skill list ([#3716](https://github.com/chmonitor/chmonitor/issues/3716)) ([d6f0634](https://github.com/chmonitor/chmonitor/commit/d6f0634cc9910ee74b911ddd62c0f8c37b20ab57))
* **agent:** compact old tool results before they go back to the model ([#3756](https://github.com/chmonitor/chmonitor/issues/3756)) ([3b79bdf](https://github.com/chmonitor/chmonitor/commit/3b79bdfe2a409176d619c7d1bca7465c7ac11ee0))
* **agent:** read the get_metrics health snapshot in one query ([#3657](https://github.com/chmonitor/chmonitor/issues/3657)) ([d37263d](https://github.com/chmonitor/chmonitor/commit/d37263d9175b22b4914f9fa8c7d47fb7d757a665))
* **agent:** skip MCP endpoints Workers cannot reach before DNS ([#3599](https://github.com/chmonitor/chmonitor/issues/3599)) ([8d4a6f2](https://github.com/chmonitor/chmonitor/commit/8d4a6f2997dcc58a0e6176bbefdd8cf13f201183)), closes [#3560](https://github.com/chmonitor/chmonitor/issues/3560)
* **agent:** stream one text delta per model delta, not per char ([#3598](https://github.com/chmonitor/chmonitor/issues/3598)) ([36d737e](https://github.com/chmonitor/chmonitor/commit/36d737e4e106081494300151fb45061da896b8ec)), closes [#3560](https://github.com/chmonitor/chmonitor/issues/3560)
* **api:** run host-status Fleet queries concurrently ([#3593](https://github.com/chmonitor/chmonitor/issues/3593)) ([5cb0449](https://github.com/chmonitor/chmonitor/commit/5cb044933b10ce907375b40bd79239f318f7583f))
* **charts:** scan query_log once per count card ([#3633](https://github.com/chmonitor/chmonitor/issues/3633)) ([4ad5ac0](https://github.com/chmonitor/chmonitor/commit/4ad5ac0580de69ca5d446dd78e72a052f754fd9c))
* **dashboard:** restrict remaining system.tables scans to local database engines ([#3692](https://github.com/chmonitor/chmonitor/issues/3692)) ([f3b7f7c](https://github.com/chmonitor/chmonitor/commit/f3b7f7c388e205489ea7a67f96a2b31aa2c628e9)), closes [#3688](https://github.com/chmonitor/chmonitor/issues/3688)
* **health:** cache capability probes, stop retrying failing clusterAllReplicas, batch the small KPIs ([#3691](https://github.com/chmonitor/chmonitor/issues/3691)) ([c5daa75](https://github.com/chmonitor/chmonitor/commit/c5daa7504806a0c1a361753cfa1788a34369c8df))
* **health:** restrict health scans to local database engines ([#3686](https://github.com/chmonitor/chmonitor/issues/3686)) ([6ccd531](https://github.com/chmonitor/chmonitor/commit/6ccd531c4a9747880255d9e436ae3ed20e421cd3))
* **mcp:** read one query for get_metrics ([#3656](https://github.com/chmonitor/chmonitor/issues/3656)) ([5019592](https://github.com/chmonitor/chmonitor/commit/50195928c8335d2515fddfb21c9c98398dab4925)), closes [#3644](https://github.com/chmonitor/chmonitor/issues/3644)
* **query:** time-bound scans of query_log and part_log ([#3771](https://github.com/chmonitor/chmonitor/issues/3771)) ([2a53c9c](https://github.com/chmonitor/chmonitor/commit/2a53c9c3bbb233c549f49b0543b6541b80f9ccb6))

## [0.3.6](https://github.com/chmonitor/chmonitor/compare/v0.3.5...v0.3.6) (2026-09-25)


### ✨ Features

* **agent:** read-only PeerDB mirror-status tool ([#3411](https://github.com/chmonitor/chmonitor/issues/3411)) ([5ab290a](https://github.com/chmonitor/chmonitor/commit/5ab290a54fdf7465e764dc90ad1cd57882c977e8))
* **alerts:** add customizable webhook targets ([#3418](https://github.com/chmonitor/chmonitor/issues/3418)) ([b30b862](https://github.com/chmonitor/chmonitor/commit/b30b862bd4837dca037f7d2b22f036af31774766))
* **alerts:** configure custom webhooks via Helm ([#3419](https://github.com/chmonitor/chmonitor/issues/3419)) ([b3dcbd4](https://github.com/chmonitor/chmonitor/commit/b3dcbd49ca576a93a39fce8cae11346be38db923)), closes [#3414](https://github.com/chmonitor/chmonitor/issues/3414)
* **peerdb:** issue alerting — classify, format, validate, audit, investigate before delivery ([#3408](https://github.com/chmonitor/chmonitor/issues/3408)) ([f668f22](https://github.com/chmonitor/chmonitor/commit/f668f22c7c3c4e8e8303d40afd2eb54f8d85e7fb))
* **peerdb:** read-only fleet metrics and AI insights support ([#3412](https://github.com/chmonitor/chmonitor/issues/3412)) ([a9d4a47](https://github.com/chmonitor/chmonitor/commit/a9d4a478fd831750a343213e8f888ddc43186173)), closes [#3410](https://github.com/chmonitor/chmonitor/issues/3410)
* **peerdb:** runtime alert cycle — collector, orchestrator, sweep dispatch wiring ([#3415](https://github.com/chmonitor/chmonitor/issues/3415)) ([d4e57c1](https://github.com/chmonitor/chmonitor/commit/d4e57c1726c93aacee5fb8df46934bbb2026e698))


### 🐛 Bug Fixes

* **dashboard:** keep header controls right-aligned ([#3417](https://github.com/chmonitor/chmonitor/issues/3417)) ([9a1f842](https://github.com/chmonitor/chmonitor/commit/9a1f84295a3c405060ac743f6367b69b0ab0a243))
* **landing:** valid Product JSON-LD for merchant listings ([#3402](https://github.com/chmonitor/chmonitor/issues/3402)) ([d9e91d7](https://github.com/chmonitor/chmonitor/commit/d9e91d703ff556ca77737231764fa09876428a1f))
* **peerdb:** close auth and cache isolation gaps ([#3425](https://github.com/chmonitor/chmonitor/issues/3425)) ([19240b7](https://github.com/chmonitor/chmonitor/commit/19240b723af31509bb399091960a5465d35709d6))
* **peerdb:** preserve alert auth and recovery state ([#3426](https://github.com/chmonitor/chmonitor/issues/3426)) ([1f1b306](https://github.com/chmonitor/chmonitor/commit/1f1b306be9cd33e06733a5c7965e5252b24b2748))
* **peerdb:** secure metrics cache and auth parity ([#3420](https://github.com/chmonitor/chmonitor/issues/3420)) ([0cec85c](https://github.com/chmonitor/chmonitor/commit/0cec85cf8a7eb8e1b106b33fe2e2f451e70f2a04))
* **peerdb:** send uppercase log level and normalize mirror-log shapes ([#3409](https://github.com/chmonitor/chmonitor/issues/3409)) ([968d26d](https://github.com/chmonitor/chmonitor/commit/968d26d445e510f715e9098029aa6e4f5543b3c1))

## [0.3.5](https://github.com/chmonitor/chmonitor/compare/v0.3.4...v0.3.5) (2026-09-21)


### ✨ Features

* **cli:** add local named connections ([#3356](https://github.com/chmonitor/chmonitor/issues/3356)) ([2209b61](https://github.com/chmonitor/chmonitor/commit/2209b611ce1ca052c416c481832d7279db63f475))
* **dashboard:** Essential first-run sidebar with hover-add and More flyout ([#3345](https://github.com/chmonitor/chmonitor/issues/3345)) ([2e83247](https://github.com/chmonitor/chmonitor/commit/2e832479649df44316e3e75197f7cd54063fae17))
* **dashboard:** Essential heading dialog to add/remove group children ([#3353](https://github.com/chmonitor/chmonitor/issues/3353)) ([0f582f0](https://github.com/chmonitor/chmonitor/commit/0f582f0d17a05afa93c3a170c8aefdc6eb4bc2bf))
* **dashboard:** slim default sidebar to day-to-day pages ([#3294](https://github.com/chmonitor/chmonitor/issues/3294)) ([766e90e](https://github.com/chmonitor/chmonitor/commit/766e90ed4be595a03cf7871f5561cc65493b773e))
* **docs:** add Home and Dashboard CTAs on every docs page ([#3378](https://github.com/chmonitor/chmonitor/issues/3378)) ([176ee6b](https://github.com/chmonitor/chmonitor/commit/176ee6b599bb8ce7e380b4dc543bace702ea1514)), closes [#3376](https://github.com/chmonitor/chmonitor/issues/3376)
* **landing:** add /clickhouse-dashboard SEO pillar ([#3385](https://github.com/chmonitor/chmonitor/issues/3385)) ([6ff9912](https://github.com/chmonitor/chmonitor/commit/6ff9912a0b68a05061db413ea4a8e312a502d718)), closes [#3374](https://github.com/chmonitor/chmonitor/issues/3374)
* **landing:** add /clickhouse-monitoring SEO pillar ([#3384](https://github.com/chmonitor/chmonitor/issues/3384)) ([9d138f1](https://github.com/chmonitor/chmonitor/commit/9d138f18230be0466f29a0ff26b437048a878b0a)), closes [#3373](https://github.com/chmonitor/chmonitor/issues/3373)
* **landing:** Polar donate checkout with custom amount ([#3369](https://github.com/chmonitor/chmonitor/issues/3369)) ([1119f89](https://github.com/chmonitor/chmonitor/commit/1119f897d6f29eb89f7e2d79b696140033024c2a)), closes [#3368](https://github.com/chmonitor/chmonitor/issues/3368)
* **landing:** rename Pricing to License and add donate chips ([#3367](https://github.com/chmonitor/chmonitor/issues/3367)) ([a81f892](https://github.com/chmonitor/chmonitor/commit/a81f89278fa6f0c116f9f1092da3aeaa744e2681)), closes [#3366](https://github.com/chmonitor/chmonitor/issues/3366)
* **site:** shared header/nav between landing and telemetry ([#3396](https://github.com/chmonitor/chmonitor/issues/3396)) ([db4d936](https://github.com/chmonitor/chmonitor/commit/db4d93688a8a4174a77ccc64761ca867f426192e))


### 🐛 Bug Fixes

* **advisor:** batch correctness, sanitization, and weekly report integration ([#3340](https://github.com/chmonitor/chmonitor/issues/3340)) ([27d6b7d](https://github.com/chmonitor/chmonitor/commit/27d6b7da9638b70443210690234dbc75caf7875b))
* **api:** auth + rate-limit guards on public probe endpoints ([#3391](https://github.com/chmonitor/chmonitor/issues/3391)) ([a95a708](https://github.com/chmonitor/chmonitor/commit/a95a708c5cd2e17d73c6177b94ccb8678a3a121d))
* **api:** redact ClickHouse host credentials in public responses ([#3397](https://github.com/chmonitor/chmonitor/issues/3397)) ([4eb6976](https://github.com/chmonitor/chmonitor/commit/4eb6976a3f8a07ae5036485982d3ae761dd2897f))
* **api:** validate hostId and harden public route error handling ([#3393](https://github.com/chmonitor/chmonitor/issues/3393)) ([ee3ccf6](https://github.com/chmonitor/chmonitor/commit/ee3ccf6a7df45398c8032d48cdbe9036d2e8713a))
* **auth:** harden device/cron/api-key surfaces and add route tests ([#3339](https://github.com/chmonitor/chmonitor/issues/3339)) ([c08807d](https://github.com/chmonitor/chmonitor/commit/c08807d02cd9b6e4fa5afff625aa17bd9b705983))
* **ci:** pass CHM_POLAR_DONATE_* from cloud-hooks env on deploy ([#3370](https://github.com/chmonitor/chmonitor/issues/3370)) ([f9cc505](https://github.com/chmonitor/chmonitor/commit/f9cc50565c56dac343a9b3e25b8db5d470744a4e))
* **cli:** assemble report metrics from the repo root ([#3357](https://github.com/chmonitor/chmonitor/issues/3357)) ([28930d8](https://github.com/chmonitor/chmonitor/commit/28930d8d3a1cf4fcbea97dd83ebfa578db0116a6))
* **cli:** body-read errors, plaintext purge, rust consumer map ([#3337](https://github.com/chmonitor/chmonitor/issues/3337)) ([5421804](https://github.com/chmonitor/chmonitor/commit/5421804554d642ee02d64ea8b1b6cbb413b671e4))
* **cloud-hooks:** billing hardening, logging, and dead-code cleanup ([#3342](https://github.com/chmonitor/chmonitor/issues/3342)) ([36183db](https://github.com/chmonitor/chmonitor/commit/36183db3aec991d57abe8097cb408d3eee07e6ba))
* **dashboard:** a11y polish — labels, focus rings, status announcements ([#3395](https://github.com/chmonitor/chmonitor/issues/3395)) ([419a082](https://github.com/chmonitor/chmonitor/commit/419a082f251ae89086fd61d10cf4a69682ecd9cc))
* **dashboard:** address remaining a11y findings from browser sweep ([#3401](https://github.com/chmonitor/chmonitor/issues/3401)) ([9aefc54](https://github.com/chmonitor/chmonitor/commit/9aefc54cb17cfc3efd18af6f968e16a78c2c9448))
* **dashboard:** center the What's new dialog in the viewport ([#3344](https://github.com/chmonitor/chmonitor/issues/3344)) ([df2d270](https://github.com/chmonitor/chmonitor/commit/df2d270f5dc38fff41017f62c0635564f8b95184))
* **dashboard:** command palette Enter activates the highlighted row ([#3350](https://github.com/chmonitor/chmonitor/issues/3350)) ([3dfd0c6](https://github.com/chmonitor/chmonitor/commit/3dfd0c625088617834aae6bd9e07c947dfbaccef))
* **dashboard:** compact 375 day switcher and scroll overview tabs ([#3293](https://github.com/chmonitor/chmonitor/issues/3293)) ([34113ac](https://github.com/chmonitor/chmonitor/commit/34113acaaa926c1a4d1f50946487e50ab6e89f3f))
* **dashboard:** keep Essential sidebar as parent/child groups ([#3349](https://github.com/chmonitor/chmonitor/issues/3349)) ([532fc04](https://github.com/chmonitor/chmonitor/commit/532fc040dbd34541e8b5a183a497406457aa5942))
* **dashboard:** keep header title readable at 768 ([#3297](https://github.com/chmonitor/chmonitor/issues/3297)) ([70b41df](https://github.com/chmonitor/chmonitor/commit/70b41df0e1eedcd3c95d1909d20de33ca3c30a84))
* **dashboard:** keep Navigation presets and Show all inside a 375 dialog ([#3299](https://github.com/chmonitor/chmonitor/issues/3299)) ([192a7d7](https://github.com/chmonitor/chmonitor/commit/192a7d738b3c2bd3aa3e1beaa5f65361557288bb))
* **dashboard:** part-log UX hygiene — dead controls, error surfacing, a11y ([#3394](https://github.com/chmonitor/chmonitor/issues/3394)) ([a3c2bbe](https://github.com/chmonitor/chmonitor/commit/a3c2bbe5e0b6ce2dd3df8128cbfc68f999986c62))
* **dashboard:** resilient clipboard copy in assistant action bar ([#3390](https://github.com/chmonitor/chmonitor/issues/3390)) ([0c751d2](https://github.com/chmonitor/chmonitor/commit/0c751d23c63e812c2a0f6ae1b5697f9f0a94ff38))
* **dashboard:** resolve nested interactive controls in sidebar nav ([#3399](https://github.com/chmonitor/chmonitor/issues/3399)) ([1a64b66](https://github.com/chmonitor/chmonitor/commit/1a64b668eeebddd827dcdd398f54062a0e86dfc5))
* **dashboard:** set nativeButton=false on Button render-prop call sites ([#3400](https://github.com/chmonitor/chmonitor/issues/3400)) ([1dba508](https://github.com/chmonitor/chmonitor/commit/1dba508a67367e9a21c7f05aa031a2adc81ca4ba))
* **dashboard:** sidebar group + after label, chevron flush right ([#3388](https://github.com/chmonitor/chmonitor/issues/3388)) ([c6135e6](https://github.com/chmonitor/chmonitor/commit/c6135e640f11856f035e2c44fd834fa8206098d7))
* **dashboard:** sidebar overlay chrome, nested active, host-scoped cache ([#3363](https://github.com/chmonitor/chmonitor/issues/3363)) ([6253170](https://github.com/chmonitor/chmonitor/commit/62531700059335509f630b5a95cdd4f7883830f6))
* **dashboard:** wrap overview metric cards before they crush ([#3298](https://github.com/chmonitor/chmonitor/issues/3298)) ([b6a05ee](https://github.com/chmonitor/chmonitor/commit/b6a05eef46df0bc40a1c36711f6a3c75d18b7319))
* **deps:** migrate pnpm settings and close audit batch issues ([#3338](https://github.com/chmonitor/chmonitor/issues/3338)) ([a10872a](https://github.com/chmonitor/chmonitor/commit/a10872ac6afda2229361fd74c2a19d65b2933179))
* **docs:** Mermaid loading placeholder while hydrating ([#3382](https://github.com/chmonitor/chmonitor/issues/3382)) ([19c0c71](https://github.com/chmonitor/chmonitor/commit/19c0c71f325d349d7ae1546deba6a8d95f1cd72c))
* **landing:** brand alt on nav logo SVG ([#3389](https://github.com/chmonitor/chmonitor/issues/3389)) ([7c4bff2](https://github.com/chmonitor/chmonitor/commit/7c4bff2a9d70bca0d45865c8bdd7f3e3a40f8443)), closes [#3387](https://github.com/chmonitor/chmonitor/issues/3387)
* **landing:** crawlable JSON-LD and image alts ([#3383](https://github.com/chmonitor/chmonitor/issues/3383)) ([573504e](https://github.com/chmonitor/chmonitor/commit/573504e50cab93a0b15b4e843f2b745a71754aef))
* **landing:** stop shipping an empty changelog page ([#3287](https://github.com/chmonitor/chmonitor/issues/3287)) ([3cffdc3](https://github.com/chmonitor/chmonitor/commit/3cffdc32917d3b74ffddd494ab8969c223cd1e12))


### ⚡ Performance

* **test:** StatTile, lazy markdown, query-insights batch, sweep parity, diff tests ([#3341](https://github.com/chmonitor/chmonitor/issues/3341)) ([b0037ab](https://github.com/chmonitor/chmonitor/commit/b0037ab496a76c53ff8f5aa169b9633c19c97dc1))

## [0.3.4](https://github.com/chmonitor/chmonitor/compare/v0.3.3...v0.3.4) (2026-08-24)


### ✨ Features

* **advisor:** copyable local vs ON CLUSTER DDL variants ([#3151](https://github.com/chmonitor/chmonitor/issues/3151)) ([2a6339a](https://github.com/chmonitor/chmonitor/commit/2a6339acb84a299aea587743e521b7d511c36c54))
* **advisor:** default Schema tab with explorer tree ([#3267](https://github.com/chmonitor/chmonitor/issues/3267)) ([ed06ca2](https://github.com/chmonitor/chmonitor/commit/ed06ca27e625a4605709047961a4e471e357d13f))
* **advisor:** table-level schema advice, TTL inventory, and health check ([#3196](https://github.com/chmonitor/chmonitor/issues/3196)) ([de588fa](https://github.com/chmonitor/chmonitor/commit/de588fa36a118f8b7d4c32bae4d0f84103d8aa72))
* **agent:** allow cloud demo guests to chat ([#3055](https://github.com/chmonitor/chmonitor/issues/3055)) ([9c6859a](https://github.com/chmonitor/chmonitor/commit/9c6859acc086ed3c054988a8d3b759458bf1a1ec))
* **agent:** allowlist Firecrawl scrape domains ([#3181](https://github.com/chmonitor/chmonitor/issues/3181)) ([d574117](https://github.com/chmonitor/chmonitor/commit/d574117bd833a1c7e8d395aa579b79a48dcf8d37))
* **agent:** collapse sidebars when starting from a suggestion ([#3273](https://github.com/chmonitor/chmonitor/issues/3273)) ([a4aa909](https://github.com/chmonitor/chmonitor/commit/a4aa909b6c030984804b454f270e143fec3faab5))
* **agent:** connect keyless Firecrawl MCP by default ([#3062](https://github.com/chmonitor/chmonitor/issues/3062)) ([1004573](https://github.com/chmonitor/chmonitor/commit/10045731f74bd0878e58b79a3e152903bbc4eb49))
* **agent:** polish chat messages, tools, and markdown ([#3058](https://github.com/chmonitor/chmonitor/issues/3058)) ([8415eac](https://github.com/chmonitor/chmonitor/commit/8415eacaa9f22d12a1f9af7b3a2c6b3c68d75367))
* **agents:** make follow-up suggestions tool-aware and anchor them to the composer ([#3040](https://github.com/chmonitor/chmonitor/issues/3040)) ([301bf22](https://github.com/chmonitor/chmonitor/commit/301bf22ab42767af170b4079ee2fa370a5f7c5e8))
* **billing:** collect company details before Polar checkout ([#3047](https://github.com/chmonitor/chmonitor/issues/3047)) ([a1ea70d](https://github.com/chmonitor/chmonitor/commit/a1ea70d72c2a91267b09f72100ca7c3d3fab74ea))
* **billing:** run license checkout on cloud-hooks ([#3046](https://github.com/chmonitor/chmonitor/issues/3046)) ([d174521](https://github.com/chmonitor/chmonitor/commit/d174521b11715403b5481e9a33ab646ea8a49291))
* **billing:** show licenses and drop Polar plan gate ([#3045](https://github.com/chmonitor/chmonitor/issues/3045)) ([46fa668](https://github.com/chmonitor/chmonitor/commit/46fa66837a049b80931d3044d2e072db305c0ce4))
* **blog:** list posts on marketing llms and preview on CI ([#3257](https://github.com/chmonitor/chmonitor/issues/3257)) ([aa854f8](https://github.com/chmonitor/chmonitor/commit/aa854f8e3ef4f3a2cb5ce6894d30061471ff7c8d))
* **blog:** multi-column image rows wider than the text ([#3178](https://github.com/chmonitor/chmonitor/issues/3178)) ([af2f194](https://github.com/chmonitor/chmonitor/commit/af2f19412366889842ec1c824f0c3fcdd2c9d530))
* **blog:** recap 0.3.x patches and what is next ([#3166](https://github.com/chmonitor/chmonitor/issues/3166)) ([1d6bf13](https://github.com/chmonitor/chmonitor/commit/1d6bf13823c4ec6d2f5a25b9bb69059f4374620c))
* **blog:** rewrite license post and stop counting replicas ([#3216](https://github.com/chmonitor/chmonitor/issues/3216)) ([528f7a2](https://github.com/chmonitor/chmonitor/commit/528f7a2fed077245ee90f5ac5ae2319933f0d4d2))
* **blog:** rewrite license post and stop counting replicas ([#3217](https://github.com/chmonitor/chmonitor/issues/3217)) ([995b8b4](https://github.com/chmonitor/chmonitor/commit/995b8b462a73ee3895f716f78c0778a0275139b2))
* **blog:** rewrite v0.3.3 and publish v0.3.4 ([#3167](https://github.com/chmonitor/chmonitor/issues/3167)) ([00eaf79](https://github.com/chmonitor/chmonitor/commit/00eaf79a893c8dae77e10d6d10483fbcbe10e97d))
* **blog:** zoom screenshots from a top-right control ([#3277](https://github.com/chmonitor/chmonitor/issues/3277)) ([910fc4a](https://github.com/chmonitor/chmonitor/commit/910fc4a2ee40eaf9b3acf385bffa77542e168bed))
* **cli:** add chm upgrade alias and explicit update fallbacks ([#3147](https://github.com/chmonitor/chmonitor/issues/3147)) ([7889840](https://github.com/chmonitor/chmonitor/commit/7889840a268ceebd16a0200955bd48e3e4a8fe90))
* **cli:** auth auto-detect, TUI panes, and chm/chmonitor alias ([#3185](https://github.com/chmonitor/chmonitor/issues/3185)) ([dd8db41](https://github.com/chmonitor/chmonitor/commit/dd8db416190a862ccc00ac1b9cbaf486ba75b56e))
* **cli:** chm rewrite with auth, channels, and self-hosted device login ([#3183](https://github.com/chmonitor/chmonitor/issues/3183)) ([91fefb4](https://github.com/chmonitor/chmonitor/commit/91fefb48a452defa83bea8938431f972c8914627))
* **cli:** chm update --beta switches channel and upgrades ([#3198](https://github.com/chmonitor/chmonitor/issues/3198)) ([4625b69](https://github.com/chmonitor/chmonitor/commit/4625b697a25a1fd40c29fdda0225bf9419b8c927))
* **cli:** launch interactive TUI by default ([#3193](https://github.com/chmonitor/chmonitor/issues/3193)) ([8e7d9b6](https://github.com/chmonitor/chmonitor/commit/8e7d9b6d263956c8b1809fcc83093085ce0248c8))
* **cli:** make chm doctor the cluster health command ([#3190](https://github.com/chmonitor/chmonitor/issues/3190)) ([8a26be8](https://github.com/chmonitor/chmonitor/commit/8a26be8b73df86cac7e7e69cca3feec96b324b7c))
* **cli:** migrate dashboard list picker to ratatui ([#3207](https://github.com/chmonitor/chmonitor/issues/3207)) ([cd8d2f8](https://github.com/chmonitor/chmonitor/commit/cd8d2f8eb98af2fc9881faa150964ddbe39719a3))
* **cli:** overview chart TUI, dashboard list, interactive config ([#3197](https://github.com/chmonitor/chmonitor/issues/3197)) ([b47b0c7](https://github.com/chmonitor/chmonitor/commit/b47b0c7786f4f1b4be136f54e536e8923dd218f2))
* **dashboard:** add friendly What's new notes for dialog and changelog ([#3140](https://github.com/chmonitor/chmonitor/issues/3140)) ([83d8d11](https://github.com/chmonitor/chmonitor/commit/83d8d112b5aded50ab7a1600b9f5e10ff80936f7))
* **dashboard:** add role workspace presets in Settings ([#3081](https://github.com/chmonitor/chmonitor/issues/3081)) ([5996bd5](https://github.com/chmonitor/chmonitor/commit/5996bd570fe8f5901d584e698bb16f969cc0a672))
* **dashboard:** add search palette tabs, page tree, and highlights ([#3245](https://github.com/chmonitor/chmonitor/issues/3245)) ([d61a50d](https://github.com/chmonitor/chmonitor/commit/d61a50d12a17ca340380c9a3ec4502d813c1fa1f))
* **dashboard:** add Tools sidebar group ([#3115](https://github.com/chmonitor/chmonitor/issues/3115)) ([#3116](https://github.com/chmonitor/chmonitor/issues/3116)) ([8439ec9](https://github.com/chmonitor/chmonitor/commit/8439ec99e11a8cf4bf6416d5b2efceda32d94e89))
* **dashboard:** compare schema/settings across nodes with one-host preview ([#3131](https://github.com/chmonitor/chmonitor/issues/3131)) ([6c8c7eb](https://github.com/chmonitor/chmonitor/commit/6c8c7eb74db28f180e6cf975b0eead0f507271f7))
* **dashboard:** compare table schemas and recommend a copy-only plan ([#3080](https://github.com/chmonitor/chmonitor/issues/3080)) ([2e39eab](https://github.com/chmonitor/chmonitor/commit/2e39eab080e7bfc4a3e16f6c667345fa3b377a8e)), closes [#3072](https://github.com/chmonitor/chmonitor/issues/3072) [#3073](https://github.com/chmonitor/chmonitor/issues/3073)
* **dashboard:** customize sidebar from settings menu tree ([#3105](https://github.com/chmonitor/chmonitor/issues/3105)) ([ecacb6d](https://github.com/chmonitor/chmonitor/commit/ecacb6d6f85ec7792bf0c3c058c505f1ba9bddbc))
* **dashboard:** enable AI insights on demo for anonymous visitors ([#3210](https://github.com/chmonitor/chmonitor/issues/3210)) ([3fbd5b9](https://github.com/chmonitor/chmonitor/commit/3fbd5b9a556e784ad39c4eae7d3009b3b615f71b))
* **dashboard:** hide sidebar pages from the menu with undo toast ([#3124](https://github.com/chmonitor/chmonitor/issues/3124)) ([3322e58](https://github.com/chmonitor/chmonitor/commit/3322e58928649f21a2cf6a139552e6e5dacac0bc))
* **dashboard:** move Tools group to end of main menu ([#3118](https://github.com/chmonitor/chmonitor/issues/3118)) ([a9e83a0](https://github.com/chmonitor/chmonitor/commit/a9e83a011cd9a476837e4329e9d050c462b55912))
* **dashboard:** polish search, what's new, settings, and mobile nav ([#3248](https://github.com/chmonitor/chmonitor/issues/3248)) ([296f48f](https://github.com/chmonitor/chmonitor/commit/296f48f56fbb2a42ebb35282b598be001eb51f7e))
* **dashboard:** remove unused Organization page ([#3085](https://github.com/chmonitor/chmonitor/issues/3085)) ([a530565](https://github.com/chmonitor/chmonitor/commit/a530565dea85198f821ada85151df0c00da3b68a))
* **dashboard:** TTL and partition health inventory ([#3082](https://github.com/chmonitor/chmonitor/issues/3082)) ([93927b2](https://github.com/chmonitor/chmonitor/commit/93927b2b8d2f6e3f1025aabcfc827f81b218ffa8))
* **dashboard:** What's new changelog dialog next to Settings ([#3126](https://github.com/chmonitor/chmonitor/issues/3126)) ([e66ab85](https://github.com/chmonitor/chmonitor/commit/e66ab851f089a6e10d7c4f1ac3897f4c14814f95))
* **explorer:** show table schema advisor on overview ([#3079](https://github.com/chmonitor/chmonitor/issues/3079)) ([d4a0cd6](https://github.com/chmonitor/chmonitor/commit/d4a0cd616e414ca323d2486eda2f5091cc464168))
* **landing:** add CLI page at /cli ([#3189](https://github.com/chmonitor/chmonitor/issues/3189)) ([970b8c8](https://github.com/chmonitor/chmonitor/commit/970b8c88a7aabe3c360ba0d19ed87e0dec878ae0))
* **landing:** brand downloads as per-version cards with copy-link ([#3218](https://github.com/chmonitor/chmonitor/issues/3218)) ([444807c](https://github.com/chmonitor/chmonitor/commit/444807c19afaf00b93bac57fbe5c4e8a916588a5))
* **landing:** hero latest-post pill and blog restyle ([#3154](https://github.com/chmonitor/chmonitor/issues/3154)) ([8e5dc5f](https://github.com/chmonitor/chmonitor/commit/8e5dc5fc5a833d24a806c010d7941e215ad7989d))
* **landing:** interactive CLI sample on /cli ([#3195](https://github.com/chmonitor/chmonitor/issues/3195)) ([1e1ee87](https://github.com/chmonitor/chmonitor/commit/1e1ee87d58eca3117fb8e23c5fe0c006d98d8593))
* **landing:** play v0.3 film as the hero intro ([#3050](https://github.com/chmonitor/chmonitor/issues/3050)) ([2c8c83f](https://github.com/chmonitor/chmonitor/commit/2c8c83ffea397280a21429c96c9e7d01ab8f48b9))
* **landing:** pricing link in nav + customers cards ([#3215](https://github.com/chmonitor/chmonitor/issues/3215)) ([a9bff68](https://github.com/chmonitor/chmonitor/commit/a9bff68568bf4aea2daa09031a891efc17a28169))
* **landing:** render the boss pitch as an email draft ([#3048](https://github.com/chmonitor/chmonitor/issues/3048)) ([42e6b47](https://github.com/chmonitor/chmonitor/commit/42e6b47a42f0826e3921617898afd817d2f3cfc8))
* **mcp:** add Parallel Search server preset ([#3227](https://github.com/chmonitor/chmonitor/issues/3227)) ([7167715](https://github.com/chmonitor/chmonitor/commit/7167715e3313d1ce0ca0f7246496cc33bcd3e393))
* **og:** shared dune-plate social cards for all public surfaces ([#3254](https://github.com/chmonitor/chmonitor/issues/3254)) ([33e1689](https://github.com/chmonitor/chmonitor/commit/33e168911deec4367f57d09c8e627eaada64a85b))
* **peerdb:** group jobs by prefix and cache fleet totals ([#3176](https://github.com/chmonitor/chmonitor/issues/3176)) ([e470fcb](https://github.com/chmonitor/chmonitor/commit/e470fcbf916feccf94b3e6c72168bb99a9bb57a1))
* **pricing:** switch to self-hosted commercial licenses ([#3044](https://github.com/chmonitor/chmonitor/issues/3044)) ([2c32b6b](https://github.com/chmonitor/chmonitor/commit/2c32b6bbe320c283479775a36686f64a48e2ec1d))
* **schema-diff:** compact compare layout with pretty SQL diffs ([#3184](https://github.com/chmonitor/chmonitor/issues/3184)) ([5ca3416](https://github.com/chmonitor/chmonitor/commit/5ca341656ccab7f2b077734141dde5af74ccf091))
* **seo:** dedicated watch pages for launch films ([#3261](https://github.com/chmonitor/chmonitor/issues/3261)) ([d4dfd0b](https://github.com/chmonitor/chmonitor/commit/d4dfd0b8a842fd7a51c1dcf3fc91af833dae4357))
* **seo:** list every public URL in sitemap.xml and llms.txt ([#3256](https://github.com/chmonitor/chmonitor/issues/3256)) ([ca4dc16](https://github.com/chmonitor/chmonitor/commit/ca4dc16c855159eb8cf745504283b8268fd8f1dc))
* **settings-diff:** use full data table toolbar ([#3186](https://github.com/chmonitor/chmonitor/issues/3186)) ([098e862](https://github.com/chmonitor/chmonitor/commit/098e8625d8d3bde8b0ba474d331746e572ed91c0))
* **telemetry:** match landing chrome and fix row logos ([#3244](https://github.com/chmonitor/chmonitor/issues/3244)) ([24ca7e8](https://github.com/chmonitor/chmonitor/commit/24ca7e83385194d70e7b08e39a2668088b8f928b))
* **telemetry:** redesign public stats page — layout, logos, dithered bars ([#3226](https://github.com/chmonitor/chmonitor/issues/3226)) ([5c34e15](https://github.com/chmonitor/chmonitor/commit/5c34e152a68207f95b02df45949f32d111cd917c))
* **telemetry:** send CHM_LICENSE_KEY on instance ping ([#3142](https://github.com/chmonitor/chmonitor/issues/3142)) ([a65e146](https://github.com/chmonitor/chmonitor/commit/a65e146925de0c68237728536c90ba0e40174ce2))
* **ttl:** show in-range vs past-TTL bytes on inventory ([#3274](https://github.com/chmonitor/chmonitor/issues/3274)) ([adf767a](https://github.com/chmonitor/chmonitor/commit/adf767af5ee7dc670da45a0529834c72e30fa269))


### 🐛 Bug Fixes

* **advisor:** stop aggregating event_time in the history picker WHERE ([#3146](https://github.com/chmonitor/chmonitor/issues/3146)) ([22de145](https://github.com/chmonitor/chmonitor/commit/22de145a2f336ccbe858f4a906e44c5941cfe368))
* **advisor:** treat table-less SQL as a guided empty state ([#3148](https://github.com/chmonitor/chmonitor/issues/3148)) ([a8126c8](https://github.com/chmonitor/chmonitor/commit/a8126c8950f70f0fa9c329408f0a3908a4640c1f))
* **agent:** cap the tool loop at 16 steps ([#3056](https://github.com/chmonitor/chmonitor/issues/3056)) ([362ae03](https://github.com/chmonitor/chmonitor/commit/362ae0386b110505fc76d77b319ffcd3cfb783d9))
* **agent:** default cloud guests to LongCat and cover every tool ([#3070](https://github.com/chmonitor/chmonitor/issues/3070)) ([4410109](https://github.com/chmonitor/chmonitor/commit/4410109e5e03f7cacdece2fd559f8befb0d8b10a))
* **agent:** fix first-message-of-session failure, stop masking tool errors ([#3039](https://github.com/chmonitor/chmonitor/issues/3039)) ([11cf5e0](https://github.com/chmonitor/chmonitor/commit/11cf5e09c010e5c1fedfc8026aff746a2b923dc4))
* **agent:** keep tool loop after first call and persist AgentState titles ([#3064](https://github.com/chmonitor/chmonitor/issues/3064)) ([764045f](https://github.com/chmonitor/chmonitor/commit/764045ffb115b0ddd7395ee18d281bc30da61263))
* **agents:** compact composer footer, fix conversation rail default ([#3037](https://github.com/chmonitor/chmonitor/issues/3037)) ([bc39915](https://github.com/chmonitor/chmonitor/commit/bc39915826b7c58a3f0f6132c9b6bc4015485c83))
* **agents:** polish tool-call rendering and assistant markdown styling ([#3041](https://github.com/chmonitor/chmonitor/issues/3041)) ([ca32930](https://github.com/chmonitor/chmonitor/commit/ca32930a9a14fe312764c5c1618a1fa09abe26f0))
* **agent:** tighten loop prompt and primitive tools ([#3053](https://github.com/chmonitor/chmonitor/issues/3053)) ([3db8773](https://github.com/chmonitor/chmonitor/commit/3db87733f866da81175e221dc4fe11efa6f35b72))
* **agent:** tighten system prompt tool order, error recovery, answer shape ([#3036](https://github.com/chmonitor/chmonitor/issues/3036)) ([09bed4e](https://github.com/chmonitor/chmonitor/commit/09bed4eb0352dd41b24568844dbd4a3c23762cdc))
* **api:** enforce readonly='1' string type in ClickHouse settings ([#3230](https://github.com/chmonitor/chmonitor/issues/3230)) ([a137e9d](https://github.com/chmonitor/chmonitor/commit/a137e9d85bbed451d2d09e72d8c090623a8eefd0))
* **blog:** give screenshot rows a shared height ([#3275](https://github.com/chmonitor/chmonitor/issues/3275)) ([d4b55d7](https://github.com/chmonitor/chmonitor/commit/d4b55d772ec2f7def37b6c3dac967f508a56e6d2))
* **blog:** hide Features/Open source/RSS and show GitHub stars ([#3159](https://github.com/chmonitor/chmonitor/issues/3159)) ([597c5f3](https://github.com/chmonitor/chmonitor/commit/597c5f3d80210c531495688ff4fe7e025c397567))
* **blog:** hover-only zoom icon and full-width lone screenshots ([#3279](https://github.com/chmonitor/chmonitor/issues/3279)) ([9cd5bba](https://github.com/chmonitor/chmonitor/commit/9cd5bba244bfbdbcb2081fd768505f770a683d38))
* **blog:** move postgres monitoring beta into Feature ([#3162](https://github.com/chmonitor/chmonitor/issues/3162)) ([881ff63](https://github.com/chmonitor/chmonitor/commit/881ff63b5356535a9b2398c9831fbd6c3c2baeb7))
* **blog:** pass host/port to astro preview without extra -- ([#3258](https://github.com/chmonitor/chmonitor/issues/3258)) ([709a8a7](https://github.com/chmonitor/chmonitor/commit/709a8a7dd7e97821c67e57d7b03f4fb7322a31dd))
* **blog:** publish customize-dashboard on 2026-08-19 ([#3161](https://github.com/chmonitor/chmonitor/issues/3161)) ([306add6](https://github.com/chmonitor/chmonitor/commit/306add69e51c5c54eeb9d1e6517d59f6b0a14a01))
* **blog:** reuse the landing nav and styles ([#3160](https://github.com/chmonitor/chmonitor/issues/3160)) ([fb846bb](https://github.com/chmonitor/chmonitor/commit/fb846bb6640c2b93eb09c6d090ea73ed69fe58ec))
* **blog:** stop header nav links wrapping and overflowing ([#3158](https://github.com/chmonitor/chmonitor/issues/3158)) ([1bb4b64](https://github.com/chmonitor/chmonitor/commit/1bb4b647231f6ecf8c13995261d56d81625a12dc))
* **cli:** cap live dashboard refresh and prune today query count ([#3204](https://github.com/chmonitor/chmonitor/issues/3204)) ([971ab33](https://github.com/chmonitor/chmonitor/commit/971ab33023f7a36509874be2c84cbee1ca121d35))
* **cli:** drop diagnose, upgrade, and completions ([#3205](https://github.com/chmonitor/chmonitor/issues/3205)) ([0f72b94](https://github.com/chmonitor/chmonitor/commit/0f72b946382266f2de9fa4ae80c9e6afb45e04a1))
* **cli:** exit after chm update and persist --beta/--stable ([#3201](https://github.com/chmonitor/chmonitor/issues/3201)) ([60b4833](https://github.com/chmonitor/chmonitor/commit/60b483388e5a085c728513e531fd406d8c590cb9))
* **cli:** find nested metrics json after artifact download ([#3243](https://github.com/chmonitor/chmonitor/issues/3243)) ([e9efda3](https://github.com/chmonitor/chmonitor/commit/e9efda30ff2d47d983e2967d21ab8df1b09e3898))
* **cli:** rank chm-v* tags by semver and polish upgrade UX ([#3149](https://github.com/chmonitor/chmonitor/issues/3149)) ([d62efdf](https://github.com/chmonitor/chmonitor/commit/d62efdf3477109d5c26a76a6e1412a69a5e73230))
* **cli:** rename crate to chmonitor and publish only on stable tags ([#3188](https://github.com/chmonitor/chmonitor/issues/3188)) ([6a4673e](https://github.com/chmonitor/chmonitor/commit/6a4673e219f9913b2e909e1070b472651a9ec08c))
* **cli:** route curl install.sh around Bot Fight Mode 403 ([7d97cf1](https://github.com/chmonitor/chmonitor/commit/7d97cf1546b1a43fc4142ad8bed1560763ce463c))
* **compare:** keep the name filter on the listing panel ([#3172](https://github.com/chmonitor/chmonitor/issues/3172)) ([ed5710e](https://github.com/chmonitor/chmonitor/commit/ed5710ea3c1f12de2dd583c75351096ba9369fb7))
* **compare:** show listing loading when switching scope ([#3174](https://github.com/chmonitor/chmonitor/issues/3174)) ([5a310df](https://github.com/chmonitor/chmonitor/commit/5a310df467c7b93d97ed3ac45514affc736666f6))
* **dashboard:** advisor pick-query dialog empty list and layout ([#3143](https://github.com/chmonitor/chmonitor/issues/3143)) ([d2969ee](https://github.com/chmonitor/chmonitor/commit/d2969eea7f798c17a8dfd745a714786510137e75))
* **dashboard:** cap refresh fan-out and remaining perf findings ([#3153](https://github.com/chmonitor/chmonitor/issues/3153)) ([11dc029](https://github.com/chmonitor/chmonitor/commit/11dc029270fe550f09302bac00aab8c6266047b6))
* **dashboard:** drop id fallback from dynamic model descriptions ([#3213](https://github.com/chmonitor/chmonitor/issues/3213)) ([59420c5](https://github.com/chmonitor/chmonitor/commit/59420c5fe6adbf9005218dd6bc9823e01da846c1))
* **dashboard:** enlarge header utility icons to 44px on phones ([#3110](https://github.com/chmonitor/chmonitor/issues/3110)) ([75bc145](https://github.com/chmonitor/chmonitor/commit/75bc1450dfc74aa707db7a831886303548cd16b5))
* **dashboard:** keep What's new notes scrolling above the footer ([#3136](https://github.com/chmonitor/chmonitor/issues/3136)) ([cfea7fd](https://github.com/chmonitor/chmonitor/commit/cfea7fd84247b99cf0e34720e44903693e5de3e8))
* **dashboard:** left-align Navigation tree and collapse on role select ([#3130](https://github.com/chmonitor/chmonitor/issues/3130)) ([66c54f2](https://github.com/chmonitor/chmonitor/commit/66c54f27ae8498b204d40743170cc00756d9280f))
* **dashboard:** load TTL partition inventory without missing ttl column ([#3122](https://github.com/chmonitor/chmonitor/issues/3122)) ([c28b127](https://github.com/chmonitor/chmonitor/commit/c28b1278afed5d910626f63a177cf060f2abb30c)), closes [#3121](https://github.com/chmonitor/chmonitor/issues/3121)
* **dashboard:** nest Inbound Events under Health ([#3134](https://github.com/chmonitor/chmonitor/issues/3134)) ([#3141](https://github.com/chmonitor/chmonitor/issues/3141)) ([717c38f](https://github.com/chmonitor/chmonitor/commit/717c38f8de95c7d66dc96b4887b2d87497f8dd85))
* **dashboard:** polish compare toolbar tabs and filters ([#3165](https://github.com/chmonitor/chmonitor/issues/3165)) ([ca27b3a](https://github.com/chmonitor/chmonitor/commit/ca27b3a267aa532d0b1ac3dc85cbdb1e11a5ec88))
* **dashboard:** publish real public OpenAPI spec ([#3114](https://github.com/chmonitor/chmonitor/issues/3114)) ([6715b9b](https://github.com/chmonitor/chmonitor/commit/6715b9bb5b4706344fdfb4a5174a7d1d4c89dc1f))
* **dashboard:** repair overview mobile and tablet layout ([#3103](https://github.com/chmonitor/chmonitor/issues/3103)) ([8c3917d](https://github.com/chmonitor/chmonitor/commit/8c3917dbae87bede07596240b4fe4769d2a8d17c))
* **dashboard:** serve HTML sign-in at /sign-in ([#3102](https://github.com/chmonitor/chmonitor/issues/3102)) ([06a6d5e](https://github.com/chmonitor/chmonitor/commit/06a6d5ec5ae2cf2fb4745944959817c5be8c88f0))
* **dashboard:** serve public OpenAPI spec and API docs page ([#3101](https://github.com/chmonitor/chmonitor/issues/3101)) ([2ded655](https://github.com/chmonitor/chmonitor/commit/2ded655cd1109c8f8da0a65a19a17aa17943e1df))
* **dashboard:** show overview selected tab underline in light mode ([#3200](https://github.com/chmonitor/chmonitor/issues/3200)) ([deec925](https://github.com/chmonitor/chmonitor/commit/deec9251ecb4fc29d3e06c411875b1c588ab839b))
* **docs:** add a positive run_worker_first rule so CSS deploys ([#3285](https://github.com/chmonitor/chmonitor/issues/3285)) ([f04a065](https://github.com/chmonitor/chmonitor/commit/f04a0657660f7407bc5953da1c69a3c590569f84))
* **docs:** drop trailing slashes at the Workers asset layer ([#3260](https://github.com/chmonitor/chmonitor/issues/3260)) ([d568b4d](https://github.com/chmonitor/chmonitor/commit/d568b4d8aee6eebd47c613a1d045ab8812d8666f))
* **docs:** pad article Copy Markdown and Open to 44px on phones ([#3113](https://github.com/chmonitor/chmonitor/issues/3113)) ([48acba9](https://github.com/chmonitor/chmonitor/commit/48acba9f58259bb885a4d1ea4e91937737b8e986))
* **docs:** pad mobile header search and menu to 44px ([#3112](https://github.com/chmonitor/chmonitor/issues/3112)) ([dfcdccf](https://github.com/chmonitor/chmonitor/commit/dfcdccfd88bd79cc214e3317de398215182be523))
* **docs:** serve hashed CSS instead of HTML 404s ([#3284](https://github.com/chmonitor/chmonitor/issues/3284)) ([71a4b83](https://github.com/chmonitor/chmonitor/commit/71a4b83d8139bd60b1a2a3a1c52545d74c04c732))
* **landing:** align alert-channel copy with shipped adapters ([#3097](https://github.com/chmonitor/chmonitor/issues/3097)) ([267b60a](https://github.com/chmonitor/chmonitor/commit/267b60aec3d6c787a3d8e8cd72d32f8338ecb2af))
* **landing:** brand CLI install, beta badge, and What's new scroll ([#3203](https://github.com/chmonitor/chmonitor/issues/3203)) ([43ba12f](https://github.com/chmonitor/chmonitor/commit/43ba12f6868463d11974ee80fcf5de31b2384d4c))
* **landing:** drop 01 / 08 section index labels ([#3157](https://github.com/chmonitor/chmonitor/issues/3157)) ([2e4592e](https://github.com/chmonitor/chmonitor/commit/2e4592edc6ec6da3857bcb641d5e91f987d68126))
* **landing:** hero latest post is Release or Update only ([#3265](https://github.com/chmonitor/chmonitor/issues/3265)) ([b5c0c79](https://github.com/chmonitor/chmonitor/commit/b5c0c79937af0ceaa3682732aefc2ac43f397ad7))
* **landing:** hide Pricing and Always shipping on homepage ([#3138](https://github.com/chmonitor/chmonitor/issues/3138)) ([56049bb](https://github.com/chmonitor/chmonitor/commit/56049bb80456d03872b85ac735be118bb9f09761))
* **landing:** loop the hero intro video ([#3156](https://github.com/chmonitor/chmonitor/issues/3156)) ([653df22](https://github.com/chmonitor/chmonitor/commit/653df22b085fdc2be3443c5c8f7798b5ce29ef16))
* **landing:** match boss email width to the license cards ([#3049](https://github.com/chmonitor/chmonitor/issues/3049)) ([a0ec57e](https://github.com/chmonitor/chmonitor/commit/a0ec57ef73d68febaa6fe127181b9f177f4bed4f))
* **landing:** move Cloud AI caps off the self-host FAQ ([#3098](https://github.com/chmonitor/chmonitor/issues/3098)) ([0657b6a](https://github.com/chmonitor/chmonitor/commit/0657b6a7dbc51a7e7d9bf1b7e23f801a13f4476f)), closes [#3090](https://github.com/chmonitor/chmonitor/issues/3090)
* **landing:** rebuild hero when the latest blog post changes ([#3168](https://github.com/chmonitor/chmonitor/issues/3168)) ([f3cabb0](https://github.com/chmonitor/chmonitor/commit/f3cabb0f2cb909ca5a1818fe8806be88c9810f3e))
* **landing:** restyle hero latest-post pill as title plus arrow ([#3155](https://github.com/chmonitor/chmonitor/issues/3155)) ([91117e0](https://github.com/chmonitor/chmonitor/commit/91117e01f3f96dcaad6da88840e970bae8a21e0c))
* **landing:** say four env-gated Postgres agent tools ([#3100](https://github.com/chmonitor/chmonitor/issues/3100)) ([2b0fcae](https://github.com/chmonitor/chmonitor/commit/2b0fcaedc9c1a6520e72ebfbed01b2ae8babe23e)), closes [#3093](https://github.com/chmonitor/chmonitor/issues/3093)
* **landing:** serve install.sh so curl -sSf works ([#3192](https://github.com/chmonitor/chmonitor/issues/3192)) ([87b390c](https://github.com/chmonitor/chmonitor/commit/87b390c72f821ffc98676c021fe06574ba6e693c))
* **landing:** show full self-host claim on 320px hero pill ([#3109](https://github.com/chmonitor/chmonitor/issues/3109)) ([e4d7533](https://github.com/chmonitor/chmonitor/commit/e4d753375e24206cfde886af67b3da8f01beff7f))
* **landing:** unclip mobile nav and comparison tables ([#3104](https://github.com/chmonitor/chmonitor/issues/3104)) ([e22f007](https://github.com/chmonitor/chmonitor/commit/e22f007385c8859fdc2979acefff19da3509de66))
* **mcp:** serve /api/v1/mcp/info publicly ([#3211](https://github.com/chmonitor/chmonitor/issues/3211)) ([85ad406](https://github.com/chmonitor/chmonitor/commit/85ad40688621e89d4aa8a00073059cddc5b7d29f))
* **menu:** list Data Explorer under both Tools and Tables ([#3175](https://github.com/chmonitor/chmonitor/issues/3175)) ([d6f0e62](https://github.com/chmonitor/chmonitor/commit/d6f0e62cc3f36487912563fee68e6e37817ff3c1))
* **quota:** derive guest IP key from trusted headers only ([#3233](https://github.com/chmonitor/chmonitor/issues/3233)) ([c375742](https://github.com/chmonitor/chmonitor/commit/c3757424a28e207010f234161527db95db45f39b))
* **schema-diff:** group tables in a tree and compact host pickers ([#3171](https://github.com/chmonitor/chmonitor/issues/3171)) ([06ae40f](https://github.com/chmonitor/chmonitor/commit/06ae40f703e2b9da55eb1993eda67fff3846f8e9))
* **schema-diff:** list matching tables with green checks ([#3169](https://github.com/chmonitor/chmonitor/issues/3169)) ([48de244](https://github.com/chmonitor/chmonitor/commit/48de2447aa1b90ca1cea2b438faa4df5a49a2eef))
* **schema-diff:** move diffs filter and sort onto the table sidebar ([#3173](https://github.com/chmonitor/chmonitor/issues/3173)) ([6fa9c65](https://github.com/chmonitor/chmonitor/commit/6fa9c6547bac687225e66d52ab5b506e5e17ec19))
* **schema-diff:** pretty-print DDL with UUID, ON CLUSTER, quoted names ([#3268](https://github.com/chmonitor/chmonitor/issues/3268)) ([783e312](https://github.com/chmonitor/chmonitor/commit/783e312626693d5a4814fdeb8b4136d453f3fe0d))
* **schema-diff:** share named deltas and split the page ([#3084](https://github.com/chmonitor/chmonitor/issues/3084)) ([7e13c3f](https://github.com/chmonitor/chmonitor/commit/7e13c3fccbc631c1886d5d01badbd47f89c9c524))
* **schema-diff:** show peer names and fix compare toolbar ([#3163](https://github.com/chmonitor/chmonitor/issues/3163)) ([1af0916](https://github.com/chmonitor/chmonitor/commit/1af09165ab4724cabc2b69acf78a1554a3250be8))
* **seo:** 301 apex dashboard URLs and drop slash/preview duplicates ([#3259](https://github.com/chmonitor/chmonitor/issues/3259)) ([15cc2e4](https://github.com/chmonitor/chmonitor/commit/15cc2e4f74f35fbd3537ccadbf8d8fdce7d1d2df))
* **seo:** one-hop redirects for old docs and feature URLs ([#3264](https://github.com/chmonitor/chmonitor/issues/3264)) ([4fb7706](https://github.com/chmonitor/chmonitor/commit/4fb770644dc1f05ff1855edafd68dffb9198c415))
* **seo:** stop watch-page slash redirect loop ([#3263](https://github.com/chmonitor/chmonitor/issues/3263)) ([67d21ac](https://github.com/chmonitor/chmonitor/commit/67d21ac10137eb9e03dd0e6bb3deb00b685588b4))
* **seo:** watch URLs without a version dot ([#3262](https://github.com/chmonitor/chmonitor/issues/3262)) ([df53a17](https://github.com/chmonitor/chmonitor/commit/df53a17f0c8051fcf369233c76e762b5a761dc5c))
* **settings-diff:** embed listing in the shared table chrome ([#3269](https://github.com/chmonitor/chmonitor/issues/3269)) ([ff8626b](https://github.com/chmonitor/chmonitor/commit/ff8626bcaec59533e94d989f2d509ae5006cbe9c))
* **settings-diff:** list matching settings with green checks ([#3170](https://github.com/chmonitor/chmonitor/issues/3170)) ([ba07ce7](https://github.com/chmonitor/chmonitor/commit/ba07ce70bd878ca4771da075f88783dbce0bdfed))
* **settings-diff:** show All matched when nothing differs ([#3164](https://github.com/chmonitor/chmonitor/issues/3164)) ([e87e9ca](https://github.com/chmonitor/chmonitor/commit/e87e9ca7ac501c34caa94e8a5a58cdaeb0901047))
* **sidebar:** stop pin and drag icons overlapping in Favorites ([#3034](https://github.com/chmonitor/chmonitor/issues/3034)) ([39900f6](https://github.com/chmonitor/chmonitor/commit/39900f67fceab7dc2d3d35fb3bb0aa0ae169f00d))
* **sql-builder:** reject INTO OUTFILE/INTO FILE in sql-validator ([#3229](https://github.com/chmonitor/chmonitor/issues/3229)) ([4ef0bc4](https://github.com/chmonitor/chmonitor/commit/4ef0bc4c0a15927ee45d38ca1d1e044621b64501)), closes [#3222](https://github.com/chmonitor/chmonitor/issues/3222)
* **telemetry:** bind preview Worker to production D1 ([#3246](https://github.com/chmonitor/chmonitor/issues/3246)) ([24481ec](https://github.com/chmonitor/chmonitor/commit/24481eca74e7539556cbf6266507b37c6051f29d))
* **telemetry:** fill ping dimensions instead of locking empty rows ([#3252](https://github.com/chmonitor/chmonitor/issues/3252)) ([4436c2d](https://github.com/chmonitor/chmonitor/commit/4436c2d5c72381ccd90593ca2622f17b4bdae0ba))
* **telemetry:** hide empty and unknown ClickHouse flavors ([#3249](https://github.com/chmonitor/chmonitor/issues/3249)) ([c9dba4b](https://github.com/chmonitor/chmonitor/commit/c9dba4b3bd1abd3986335b8742797d1b9ebf287d))
* **telemetry:** logos for unknown, linux, ios, android ([#3247](https://github.com/chmonitor/chmonitor/issues/3247)) ([2307f9c](https://github.com/chmonitor/chmonitor/commit/2307f9c27793fedd5f2be3d3c03c707f09c103e0))
* **telemetry:** merge empty and unknown chmonitor versions ([#3251](https://github.com/chmonitor/chmonitor/issues/3251)) ([481c4d4](https://github.com/chmonitor/chmonitor/commit/481c4d4639b029f12ad88927a94b3819563d8411))
* **telemetry:** merge empty and unknown ClickHouse versions ([#3250](https://github.com/chmonitor/chmonitor/issues/3250)) ([11201d4](https://github.com/chmonitor/chmonitor/commit/11201d4a89ac65fd0cd79f52a6f6bf3b9b89fe61))
* **ui:** keep command palette titles on one line ([#3278](https://github.com/chmonitor/chmonitor/issues/3278)) ([6e608cd](https://github.com/chmonitor/chmonitor/commit/6e608cd782518baacd83aade36cdbf65dedadb61))


### ⚡ Performance

* **dashboard:** match chart refresh intervals to data volatility ([#3096](https://github.com/chmonitor/chmonitor/issues/3096)) ([53b299f](https://github.com/chmonitor/chmonitor/commit/53b299fa57adb1db92179a350566e1a629464835)), closes [#2992](https://github.com/chmonitor/chmonitor/issues/2992)

## [0.3.3](https://github.com/chmonitor/chmonitor/compare/v0.3.2...v0.3.3) (2026-08-15)


### ✨ Features

* **agent:** cap and track guest AI usage on Cloud ([#3023](https://github.com/chmonitor/chmonitor/issues/3023)) ([02773cc](https://github.com/chmonitor/chmonitor/commit/02773cc8f56ea6862fae4ecbd270e5951b319e4c))
* **agent:** dynamic model listing, AnyRouter presets and sign-in, custom model input ([#2982](https://github.com/chmonitor/chmonitor/issues/2982)) ([5d1b482](https://github.com/chmonitor/chmonitor/commit/5d1b48226d0fb679942338223bf47bef768f84b2))
* **alerts:** simplify alert settings with templates and presets ([#3030](https://github.com/chmonitor/chmonitor/issues/3030)) ([da6ffd2](https://github.com/chmonitor/chmonitor/commit/da6ffd283db4be1e9be3dde4edd9a9d6e39b8e8a))
* **merges:** show recently completed merges when none are running ([#3033](https://github.com/chmonitor/chmonitor/issues/3033)) ([c9cdcdc](https://github.com/chmonitor/chmonitor/commit/c9cdcdc74a9b630d9aaa942f783fb5b68abef69c))
* **nav:** drag to reorder pinned favorites ([#3026](https://github.com/chmonitor/chmonitor/issues/3026)) ([f5c5fb1](https://github.com/chmonitor/chmonitor/commit/f5c5fb180bca5791f0033563350f74652559d57a))
* **ui:** add settings icon next to sign-in and avatar ([#3018](https://github.com/chmonitor/chmonitor/issues/3018)) ([0192a41](https://github.com/chmonitor/chmonitor/commit/0192a4114904725a361cfb889d999934a5f18371))


### 🐛 Bug Fixes

* **agent:** show AnyRouter sign-in only when no ANYROUTER_API_KEY is set ([#2983](https://github.com/chmonitor/chmonitor/issues/2983)) ([b2c71ea](https://github.com/chmonitor/chmonitor/commit/b2c71ea82c9ef88e16192f92cb4ebb273ec6e440))
* **api:** rate limit browser-connections test and sessions routes ([#2979](https://github.com/chmonitor/chmonitor/issues/2979)) ([a8bafc5](https://github.com/chmonitor/chmonitor/commit/a8bafc5364856c6432556563bf42e4eeea3da08e)), closes [#2978](https://github.com/chmonitor/chmonitor/issues/2978)
* **charts:** degrade optional charts when a metric_log column is missing ([#3007](https://github.com/chmonitor/chmonitor/issues/3007)) ([523fb99](https://github.com/chmonitor/chmonitor/commit/523fb99f0027d91188a08bd362d4fac48f09bf77))
* **charts:** keep area fill when log scale is enabled ([#2981](https://github.com/chmonitor/chmonitor/issues/2981)) ([ab143fc](https://github.com/chmonitor/chmonitor/commit/ab143fc7477112065b7505613a89bedab4887422))
* **charts:** pad heatmap months left to fill width ([#3017](https://github.com/chmonitor/chmonitor/issues/3017)) ([fc34acc](https://github.com/chmonitor/chmonitor/commit/fc34acc321f805c4801ec42be607d75b4f2ff8e6))
* **ci:** do not cancel in-flight main deploys ([#3006](https://github.com/chmonitor/chmonitor/issues/3006)) ([823e767](https://github.com/chmonitor/chmonitor/commit/823e767cec66dc6734fc8bcb15109ae0c9b58e12))
* **clipboard:** fall back to execCommand when navigator.clipboard is unavailable ([#2974](https://github.com/chmonitor/chmonitor/issues/2974)) ([3addd0c](https://github.com/chmonitor/chmonitor/commit/3addd0c36232df04ea62fe3d2016ed1ae03fc5bf))
* **dashboard:** keep user-settings out of the persisted query cache ([#2990](https://github.com/chmonitor/chmonitor/issues/2990)) ([dd033bd](https://github.com/chmonitor/chmonitor/commit/dd033bdbf8c72f88e60eb4753bf7e84441783068))
* **merges:** stop duplicate table column breaking the merges page ([#3029](https://github.com/chmonitor/chmonitor/issues/3029)) ([7bde351](https://github.com/chmonitor/chmonitor/commit/7bde351c81402dafa4260f0411ab6953a0cad1e1))
* **nav:** align favorite rows with the main menu ([#3028](https://github.com/chmonitor/chmonitor/issues/3028)) ([4f53b13](https://github.com/chmonitor/chmonitor/commit/4f53b1322d03e0ca28c25911f40c60f4d7d88a23))
* **nav:** hover-only pin and grip to reorder favorites ([#3027](https://github.com/chmonitor/chmonitor/issues/3027)) ([4b5791e](https://github.com/chmonitor/chmonitor/commit/4b5791e32ad9ad4b2e0345d97127acbdc13be7c5))
* **settings:** flatten dialog nav into a sectioned rail ([#3021](https://github.com/chmonitor/chmonitor/issues/3021)) ([8b6fb31](https://github.com/chmonitor/chmonitor/commit/8b6fb3111e2f40aba20f196a7031cf5f7c9d79c8))
* **settings:** keep theme on Appearance only ([#3024](https://github.com/chmonitor/chmonitor/issues/3024)) ([1ea92ae](https://github.com/chmonitor/chmonitor/commit/1ea92ae01ee3079737b125b0ab40fc0501b54dee))
* **settings:** pick Dim or Hide with menu demos ([#3025](https://github.com/chmonitor/chmonitor/issues/3025)) ([2204c8f](https://github.com/chmonitor/chmonitor/commit/2204c8f7c7aeeb88668029aa86bf60fa996a9303))
* **settings:** put light and dark theme on General ([#3020](https://github.com/chmonitor/chmonitor/issues/3020)) ([106bd73](https://github.com/chmonitor/chmonitor/commit/106bd7319070ad3884c5bb6836af95adb0f46904))
* **settings:** put theme on a compact window-preview row ([#3022](https://github.com/chmonitor/chmonitor/issues/3022)) ([895bc48](https://github.com/chmonitor/chmonitor/commit/895bc48e6565177b827f9e06a6f7f46fd9245208))
* **settings:** stabilize dialog and polish timezone, palette, units ([#3019](https://github.com/chmonitor/chmonitor/issues/3019)) ([7aca4db](https://github.com/chmonitor/chmonitor/commit/7aca4db285770986dc1eeaef6f90a3d5db43973c))
* **ui:** reveal agent and notification actions on keyboard focus ([#3010](https://github.com/chmonitor/chmonitor/issues/3010)) ([7239d64](https://github.com/chmonitor/chmonitor/commit/7239d647c6c423822082b8f83a35b9ec2ec259d9))
* **ui:** reveal console and MCP copy actions on keyboard focus ([#3008](https://github.com/chmonitor/chmonitor/issues/3008)) ([14e7daa](https://github.com/chmonitor/chmonitor/commit/14e7daad5acff98f696960ce96e27242a96ffc4c))
* **ui:** reveal leftover query-page hover controls on keyboard focus ([#3011](https://github.com/chmonitor/chmonitor/issues/3011)) ([bb69bdd](https://github.com/chmonitor/chmonitor/commit/bb69bddcdccf265e0d56aab0713f51181e525642))
* **ui:** reveal query-row actions on keyboard focus ([#3012](https://github.com/chmonitor/chmonitor/issues/3012)) ([2c4018d](https://github.com/chmonitor/chmonitor/commit/2c4018df862044232b0706f545113a16a40143dd))
* **ui:** show data-table header controls on keyboard focus ([#3013](https://github.com/chmonitor/chmonitor/issues/3013)) ([adb3fb7](https://github.com/chmonitor/chmonitor/commit/adb3fb7cae7810fe50c06070e383d764b2432bc1))
* **ui:** small health and insights keyboard/empty polish ([#3015](https://github.com/chmonitor/chmonitor/issues/3015)) ([4b8b55d](https://github.com/chmonitor/chmonitor/commit/4b8b55d6ece3b1048b9af67e596c2b5aae9a79c1))
* **ui:** small host and connection empty-state polish ([#3016](https://github.com/chmonitor/chmonitor/issues/3016)) ([1c6247e](https://github.com/chmonitor/chmonitor/commit/1c6247e6979972d8d7952dad5953ef8f30d5d660))
* **ui:** small settings and sidebar keyboard polish ([#3009](https://github.com/chmonitor/chmonitor/issues/3009)) ([b53e6aa](https://github.com/chmonitor/chmonitor/commit/b53e6aa56001a76bfe4d03ae795d129040e45cd9))
* **workspace:** exclude test files from query-advisor-core type-check ([#2973](https://github.com/chmonitor/chmonitor/issues/2973)) ([f20bd79](https://github.com/chmonitor/chmonitor/commit/f20bd79a9895534c10b60827451fa72a3a15acac))


### ⚡ Performance

* **agent:** load the floating agent's chunk on first open, not on page load ([#2996](https://github.com/chmonitor/chmonitor/issues/2996)) ([41d4763](https://github.com/chmonitor/chmonitor/commit/41d476379f791aa9eda68d3bfc87c364b6357667)), closes [#2995](https://github.com/chmonitor/chmonitor/issues/2995)
* **charts:** lazy-load the zoom dialog so charts stop shipping the data-table ([#3001](https://github.com/chmonitor/chmonitor/issues/3001)) ([d736ff1](https://github.com/chmonitor/chmonitor/commit/d736ff19f83fde779fdedd224c0ebf5303b9ebff)), closes [#3000](https://github.com/chmonitor/chmonitor/issues/3000)
* **charts:** stop shipping unread columns in new-parts-created ([#2991](https://github.com/chmonitor/chmonitor/issues/2991)) ([bc10ad3](https://github.com/chmonitor/chmonitor/commit/bc10ad3b36e4fc3eefe4d9c75197d796708d2427)), closes [#2986](https://github.com/chmonitor/chmonitor/issues/2986)
* **dashboard:** dedupe user-settings fetch through TanStack Query ([#2988](https://github.com/chmonitor/chmonitor/issues/2988)) ([a616404](https://github.com/chmonitor/chmonitor/commit/a616404ef2c8f337c83f6f94747b9ff5e419454e))
* **dashboard:** pause the last three polling sites on hidden tabs ([#3004](https://github.com/chmonitor/chmonitor/issues/3004)) ([8cd382b](https://github.com/chmonitor/chmonitor/commit/8cd382b4ffaf4ac6dcf818a42de0914eb94826ba)), closes [#3003](https://github.com/chmonitor/chmonitor/issues/3003)
* **data-table:** defer react-markdown out of the eager formatter registry ([#2998](https://github.com/chmonitor/chmonitor/issues/2998)) ([f1aa749](https://github.com/chmonitor/chmonitor/commit/f1aa749541caecf4a384fca7298f144b3cc3fa1f)), closes [#2997](https://github.com/chmonitor/chmonitor/issues/2997)
* **insights:** generate once per host instead of once per mounted consumer ([#2989](https://github.com/chmonitor/chmonitor/issues/2989)) ([8e4272a](https://github.com/chmonitor/chmonitor/commit/8e4272afb31ea39f654c4437e6d0ad28ab034d90)), closes [#2985](https://github.com/chmonitor/chmonitor/issues/2985)


### ♻️ Refactoring

* **menu:** move Traffic under the Insights group ([#2980](https://github.com/chmonitor/chmonitor/issues/2980)) ([ecbd8ec](https://github.com/chmonitor/chmonitor/commit/ecbd8ec31e68b7531cb94b1af63e9d6ecacce20f))

## [0.3.2](https://github.com/chmonitor/chmonitor/compare/v0.3.1...v0.3.2) (2026-08-12)


### ✨ Features

* **alerts:** redesign alert-settings channels as a configured-first card grid ([#2881](https://github.com/chmonitor/chmonitor/issues/2881)) ([382a02a](https://github.com/chmonitor/chmonitor/commit/382a02acc120ff0ff6512feaea48bca1296ee709))
* **charts:** responsive month window for the query activity heatmap ([#2874](https://github.com/chmonitor/chmonitor/issues/2874)) ([4760520](https://github.com/chmonitor/chmonitor/commit/4760520d7885efcbd608db2f345a70ada3877a16))
* **explorer:** make the table Overview tab engine-aware and denser ([#2871](https://github.com/chmonitor/chmonitor/issues/2871)) ([b6a8c6a](https://github.com/chmonitor/chmonitor/commit/b6a8c6a44b64c6d461011d256a6f4e6520489b99))
* **explorer:** sql syntax highlight for ddl ([#2872](https://github.com/chmonitor/chmonitor/issues/2872)) ([34ed2b3](https://github.com/chmonitor/chmonitor/commit/34ed2b3f0393f911c040b9719114316821c45082))
* **fleet:** add fleet summary strip, richer host metrics and sparklines ([#2880](https://github.com/chmonitor/chmonitor/issues/2880)) ([15332e7](https://github.com/chmonitor/chmonitor/commit/15332e7620f534a56c1062c79f6d6008ecb2722c))
* **mcp:** real Playground client + 2026-07-28 spec gaps + /mcp redesign ([#2882](https://github.com/chmonitor/chmonitor/issues/2882)) ([2d5ef1b](https://github.com/chmonitor/chmonitor/commit/2d5ef1b5e9b1d4eac7c1fe01644d02c2f2e2e0d1))


### 🐛 Bug Fixes

* **agent:** hide unconfigured providers and parse chat auth errors ([#2869](https://github.com/chmonitor/chmonitor/issues/2869)) ([f0ca2fa](https://github.com/chmonitor/chmonitor/commit/f0ca2fa3984e2a70660897e96f4ab8a60db9e1e8))
* **agents:** collapse conversation rail by default on small screens ([#2879](https://github.com/chmonitor/chmonitor/issues/2879)) ([c402bd6](https://github.com/chmonitor/chmonitor/commit/c402bd6a29131af065fa13ed19ac554fd930525f))
* **ai:** break mv-designer module's circular type imports ([#2963](https://github.com/chmonitor/chmonitor/issues/2963)) ([252555f](https://github.com/chmonitor/chmonitor/commit/252555fef0e2c4565f4cdf68aa6dbd86fba58e95))
* **billing:** count org seats from Clerk totalCount, not the first page ([#2923](https://github.com/chmonitor/chmonitor/issues/2923)) ([e83f490](https://github.com/chmonitor/chmonitor/commit/e83f49070ad327a40097ff6e7806d492391a9f8f))
* **charts:** drop stale 'last year' wording from the heatmap empty state ([#2878](https://github.com/chmonitor/chmonitor/issues/2878)) ([e299cd2](https://github.com/chmonitor/chmonitor/commit/e299cd2356acfbef80542c953c5c4201aa02d7c6))
* **charts:** polish Top Tables by Size toggle and scrollbar ([#2877](https://github.com/chmonitor/chmonitor/issues/2877)) ([9acde14](https://github.com/chmonitor/chmonitor/commit/9acde14bf60090a0d7b8f8549821312a7b140d70))
* **charts:** remove default black axis line from bar charts ([#2876](https://github.com/chmonitor/chmonitor/issues/2876)) ([d2731cc](https://github.com/chmonitor/chmonitor/commit/d2731ccbb651d9595045b36e005c42840621e15a))
* **ci:** harden workflows — pipefail on manifest step, pnpm caching, frozen-lockfile ([#2910](https://github.com/chmonitor/chmonitor/issues/2910)) ([976bf78](https://github.com/chmonitor/chmonitor/commit/976bf782a37a4339f0be1ad3efcd83b2de34328f)), closes [#2901](https://github.com/chmonitor/chmonitor/issues/2901) [#2890](https://github.com/chmonitor/chmonitor/issues/2890) [#2891](https://github.com/chmonitor/chmonitor/issues/2891)
* **ci:** stop deploy jobs failing on pnpm cache, 10215 secrets order, topology cycles ([#2932](https://github.com/chmonitor/chmonitor/issues/2932)) ([5672d5e](https://github.com/chmonitor/chmonitor/commit/5672d5e77d71645fa48ed106cd9c1a3cdb836d45))
* **clickhouse-client:** pool key, release leaks, credential list alignment, probe dedup ([#2961](https://github.com/chmonitor/chmonitor/issues/2961)) ([6dd137c](https://github.com/chmonitor/chmonitor/commit/6dd137cee9678157191c4a9823e11fe3323af926)), closes [#2945](https://github.com/chmonitor/chmonitor/issues/2945) [#2946](https://github.com/chmonitor/chmonitor/issues/2946) [#2947](https://github.com/chmonitor/chmonitor/issues/2947) [#2948](https://github.com/chmonitor/chmonitor/issues/2948) [#2953](https://github.com/chmonitor/chmonitor/issues/2953)
* **cloud-hooks:** collapse to a single cron trigger to fit account cron budget ([#2866](https://github.com/chmonitor/chmonitor/issues/2866)) ([b54664c](https://github.com/chmonitor/chmonitor/commit/b54664c4fecb852aeaeb6d3b078f305bd7b01d28))
* **cloud:** hard-lock cloud mode to the hosted build pipeline ([#2870](https://github.com/chmonitor/chmonitor/issues/2870)) ([5131ae9](https://github.com/chmonitor/chmonitor/commit/5131ae988bbea382d6fdb5beb096622e5cef1583))
* cluster-topology stale counter, formatBytes/Count sub-1 unit, insights long-query wording ([#2921](https://github.com/chmonitor/chmonitor/issues/2921)) ([69d7c9f](https://github.com/chmonitor/chmonitor/commit/69d7c9f160ccb59e2d93aa4867e086c8ee445e24)), closes [#2911](https://github.com/chmonitor/chmonitor/issues/2911) [#2915](https://github.com/chmonitor/chmonitor/issues/2915) [#2916](https://github.com/chmonitor/chmonitor/issues/2916)
* **dashboard:** finite clampLimit fallback and LRU memory cache ([#2956](https://github.com/chmonitor/chmonitor/issues/2956)) ([95cf5a0](https://github.com/chmonitor/chmonitor/commit/95cf5a04cdeddc2bf8347af53fbadfb706a77e53)), closes [#2952](https://github.com/chmonitor/chmonitor/issues/2952) [#2954](https://github.com/chmonitor/chmonitor/issues/2954)
* **deploy:** skip schedules API entirely — account over free cron budget ([#2868](https://github.com/chmonitor/chmonitor/issues/2868)) ([c7ca683](https://github.com/chmonitor/chmonitor/commit/c7ca6836405c55313e9298535fce7686ea6e0d1e))
* **insights:** redesign the AI Insights card, copy and popover dialog ([#2873](https://github.com/chmonitor/chmonitor/issues/2873)) ([14502f7](https://github.com/chmonitor/chmonitor/commit/14502f741f01fa417023367db5a11996926fb4e5))
* **lint:** resolve biome errors on main ([#2917](https://github.com/chmonitor/chmonitor/issues/2917)) ([c0874f7](https://github.com/chmonitor/chmonitor/commit/c0874f7d2b5c42e4b9a27b8f89cc0904fb1320a6))
* **lint:** resolve biome errors reintroduced by refactor merges ([#2931](https://github.com/chmonitor/chmonitor/issues/2931)) ([fb1e246](https://github.com/chmonitor/chmonitor/commit/fb1e246351f7efb4ef12e32d82d1fc743055c58e))
* **sidebar:** hide count/new badge when the pin action is visible ([#2875](https://github.com/chmonitor/chmonitor/issues/2875)) ([f0c29c8](https://github.com/chmonitor/chmonitor/commit/f0c29c8fe730f6e0be950ea5aa91d846efd639fc))
* **sql-builder:** render SqlFragment columns via toSql in ExtendedBuilder ([#2967](https://github.com/chmonitor/chmonitor/issues/2967)) ([ba0f29b](https://github.com/chmonitor/chmonitor/commit/ba0f29bbc0c316aba85771121188566fdfe8c79c)), closes [#2966](https://github.com/chmonitor/chmonitor/issues/2966)
* **sql-builder:** stop scanning string literals in validator; fix '/*/' comment parsing ([#2958](https://github.com/chmonitor/chmonitor/issues/2958)) ([fcaeb81](https://github.com/chmonitor/chmonitor/commit/fcaeb81630b3ae925ac969ec8c5fa3ee756c1fc1)), closes [#2949](https://github.com/chmonitor/chmonitor/issues/2949) [#2950](https://github.com/chmonitor/chmonitor/issues/2950)


### ♻️ Refactoring

* **advisor:** extract shared query-advisor-core package ([#2968](https://github.com/chmonitor/chmonitor/issues/2968)) ([cc8ec4a](https://github.com/chmonitor/chmonitor/commit/cc8ec4aa38b5aa20e6c091544c039999ea95be53)), closes [#2936](https://github.com/chmonitor/chmonitor/issues/2936) [#2940](https://github.com/chmonitor/chmonitor/issues/2940)
* **agent-api:** split the 713-line handlePost into phase modules ([#2924](https://github.com/chmonitor/chmonitor/issues/2924)) ([bb71ded](https://github.com/chmonitor/chmonitor/commit/bb71ded57e41b75750c087f389ceb4becdf9701a)), closes [#2885](https://github.com/chmonitor/chmonitor/issues/2885)
* **ai:** reuse query-advisor-core helpers in sql-analysis ([#2970](https://github.com/chmonitor/chmonitor/issues/2970)) ([a60492a](https://github.com/chmonitor/chmonitor/commit/a60492ab6fa84f929402fd9a0b172df1bf1a0e0a)), closes [#2969](https://github.com/chmonitor/chmonitor/issues/2969)
* **ai:** split mv-designer into cohesive modules ([#2960](https://github.com/chmonitor/chmonitor/issues/2960)) ([6c05ed1](https://github.com/chmonitor/chmonitor/commit/6c05ed196e95d8454b0602f30e55b7f76efd93ef)), closes [#2939](https://github.com/chmonitor/chmonitor/issues/2939)
* **charts:** collapse donut formatter, split lazy chart imports and system-charts ([#2925](https://github.com/chmonitor/chmonitor/issues/2925)) ([0187695](https://github.com/chmonitor/chmonitor/commit/018769555ddc0ee7bea95d6b9a14a3b7d0a553aa))
* **charts:** split query-count-calendar into cohesive modules ([#2957](https://github.com/chmonitor/chmonitor/issues/2957)) ([3b42fa4](https://github.com/chmonitor/chmonitor/commit/3b42fa430fb437d2eeaa7cdc902e910c65935b7f)), closes [#2941](https://github.com/chmonitor/chmonitor/issues/2941)
* **clickhouse-client:** split the fetchData funnel into testable modules ([#2926](https://github.com/chmonitor/chmonitor/issues/2926)) ([9041c1a](https://github.com/chmonitor/chmonitor/commit/9041c1a2b25855928070fbe1d4649dd5e8b6a8b5)), closes [#2893](https://github.com/chmonitor/chmonitor/issues/2893)
* **cluster-topology,data-table:** split model.ts into layers + extract DataTable hooks ([#2928](https://github.com/chmonitor/chmonitor/issues/2928)) ([fc45737](https://github.com/chmonitor/chmonitor/commit/fc457373f77ecb6068da8eb43ee5c3f78ee04497)), closes [#2886](https://github.com/chmonitor/chmonitor/issues/2886) [#2889](https://github.com/chmonitor/chmonitor/issues/2889)
* **cluster-topology:** extract pure geometry from topo-canvas ([#2959](https://github.com/chmonitor/chmonitor/issues/2959)) ([9701c95](https://github.com/chmonitor/chmonitor/commit/9701c953984a3f7085c84d44bf17ddef41c5afe5)), closes [#2943](https://github.com/chmonitor/chmonitor/issues/2943)
* **connections,menu:** split ConnectionForm and menuItemsConfig ([#2929](https://github.com/chmonitor/chmonitor/issues/2929)) ([1b1ff34](https://github.com/chmonitor/chmonitor/commit/1b1ff34ab682255ef485f867adab0198af9ffdd2)), closes [#2888](https://github.com/chmonitor/chmonitor/issues/2888) [#2897](https://github.com/chmonitor/chmonitor/issues/2897)
* **health:** split runHealthSweep into a testable pipeline ([#2919](https://github.com/chmonitor/chmonitor/issues/2919)) ([5db5784](https://github.com/chmonitor/chmonitor/commit/5db5784ad82de64a5d129b909c054b9a3d7a0786))
* **health:** split sweep dispatch into per-channel modules ([#2964](https://github.com/chmonitor/chmonitor/issues/2964)) ([2e73ebb](https://github.com/chmonitor/chmonitor/commit/2e73ebb6077f0ee36de19e7a46997fe98c5c9215)), closes [#2938](https://github.com/chmonitor/chmonitor/issues/2938)
* **routes:** split -charts-config into per-tab modules ([#2955](https://github.com/chmonitor/chmonitor/issues/2955)) ([06a277c](https://github.com/chmonitor/chmonitor/commit/06a277c05a98a4efcdc8a2c9a7a481e65c7e8e88)), closes [#2942](https://github.com/chmonitor/chmonitor/issues/2942)
* split advisor.ts and fix cross-file test mock pollution ([#2930](https://github.com/chmonitor/chmonitor/issues/2930)) ([fad191f](https://github.com/chmonitor/chmonitor/commit/fad191fdf0ca9be326a7cf3f794e0e90000705d1)), closes [#2899](https://github.com/chmonitor/chmonitor/issues/2899) [#2922](https://github.com/chmonitor/chmonitor/issues/2922)
* **sql-builder:** extract shared render engine used by builder and extension ([#2962](https://github.com/chmonitor/chmonitor/issues/2962)) ([dfc7cac](https://github.com/chmonitor/chmonitor/commit/dfc7cace9582cefd421125ff529a2d8d138304a2)), closes [#2937](https://github.com/chmonitor/chmonitor/issues/2937)
* **ui:** split tool-output, query-detail-view, and command-palette ([#2927](https://github.com/chmonitor/chmonitor/issues/2927)) ([87129b3](https://github.com/chmonitor/chmonitor/commit/87129b39016a22d56ff1fa9d0353207584ef5d79))

## [0.3.1](https://github.com/chmonitor/chmonitor/compare/v0.3.0...v0.3.1) (2026-08-11)


### ✨ Features

* **agent:** rank AnyRouter models by usage for auto pick ([#2856](https://github.com/chmonitor/chmonitor/issues/2856)) ([75bf15d](https://github.com/chmonitor/chmonitor/commit/75bf15dd7d3aa01d550ee851cc14501647105968))
* **dashboard:** interactive cluster topology drag and glass glyphs ([#2854](https://github.com/chmonitor/chmonitor/issues/2854)) ([7bc7d67](https://github.com/chmonitor/chmonitor/commit/7bc7d676f108dd439bf9d478b67e9740165c64a2))
* **mutations:** surface parts_postpone_reasons (ClickHouse 26.2+) ([#2864](https://github.com/chmonitor/chmonitor/issues/2864)) ([5ae5761](https://github.com/chmonitor/chmonitor/commit/5ae5761d8f4fd8787f7270a3d8b9efd8ebde88c5))


### 🐛 Bug Fixes

* **ci:** use shared node-based ARM64 Dockerfile for latest/release images ([#2863](https://github.com/chmonitor/chmonitor/issues/2863)) ([34ffcd3](https://github.com/chmonitor/chmonitor/commit/34ffcd3f7307f56163dea2a9349c3e8798112378)), closes [#2862](https://github.com/chmonitor/chmonitor/issues/2862)
* **cloud-hooks:** detect Polar signature failures without Error.name ([#2853](https://github.com/chmonitor/chmonitor/issues/2853)) ([dd239b1](https://github.com/chmonitor/chmonitor/commit/dd239b1fedbf9614be939a832d006b86f6672d68))
* **schema:** refresh ClickHouse version matrix through 26.7 LTS/stable ([3d4f90e](https://github.com/chmonitor/chmonitor/commit/3d4f90e532d1447b2666dba92fada955e25e2db9)), closes [#2857](https://github.com/chmonitor/chmonitor/issues/2857)


### ⚡ Performance

* **dashboard:** Worker bundle size headroom under free 3 MiB ([#2855](https://github.com/chmonitor/chmonitor/issues/2855)) ([b4a5836](https://github.com/chmonitor/chmonitor/commit/b4a58365c30e327cc79dd228948d6336677584bf))

## [0.3.0](https://github.com/chmonitor/chmonitor/compare/v0.2.16...v0.3.0) (2026-08-06)

**The TanStack Start release.** v0.3 rebuilds the dashboard on TanStack Start and
rolls up the entire v0.2 cycle (~2,200 commits since [v0.2.0](https://github.com/chmonitor/chmonitor/releases/tag/v0.2.0)):
chmonitor Cloud, Postgres monitoring (beta), PeerDB views, pluggable auth, a full
alerting engine, AI Insights, MCP, the advisor suite, traffic/ingestion views,
and dozens of new monitoring pages.

Full narrative: [v0.3 — What's New](docs/content/reference/releases/v0-3.mdx) ·
Upgrade guide: [Migrate to v0.3](docs/content/reference/migrating/v0-3.mdx).
Per-patch detail for the 0.2.x line remains in the sections below.

### 💥 Breaking Changes

- **Runtime app switched from Next.js to TanStack Start** — `apps/dashboard` is
  now the TanStack Start app (the legacy Next.js app was removed). Same features,
  routes, and ClickHouse setup ([#1392](https://github.com/chmonitor/chmonitor/issues/1392)).
- **Browser env vars renamed `NEXT_PUBLIC_*` → `VITE_*`** (build-time inlined).
  Old `NEXT_PUBLIC_*` names still work as a compatibility fallback, so the rename
  is recommended but not required for most self-hosters.
- **Docker entrypoint changed** from `node server.js` (OpenNext standalone) to
  `node server/index.mjs` (Nitro node-server). Port `3000` and `/api/healthz` are
  unchanged.

### 🔧 Environment Changes

| Old (v0.2) | New (v0.3) | Notes |
|---|---|---|
| `NEXT_PUBLIC_AUTH_PROVIDER` | `VITE_AUTH_PROVIDER` | client; server uses `CHM_AUTH_PROVIDER` |
| `NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY` | `VITE_CLERK_PUBLISHABLE_KEY` | client, build-time |
| `NEXT_PUBLIC_FEATURE_CONVERSATION_DB` | `VITE_FEATURE_CONVERSATION_DB` | client, build-time |
| `NEXT_PUBLIC_AUTOCOMPLETE_LIMIT` | `VITE_AUTOCOMPLETE_LIMIT` | client, build-time |
| `NEXT_PUBLIC_RUNNING_QUERIES_REFRESH_MS` | `VITE_RUNNING_QUERIES_REFRESH_MS` | client, build-time |
| `CLICKHOUSE_*`, `CHM_*`, `CLERK_SECRET_KEY`, `*_API_KEY` | _unchanged_ | server vars |

New optional vars include: `CHM_AUTH_PROVIDER` (`none|clerk|proxy|trusted`),
`CHM_DEPLOYMENT_MODE` (`oss|cloud`), `CHM_API_KEY_SECRET`,
`CHM_CF_ACCESS_TEAM_DOMAIN` + `CHM_CF_ACCESS_AUD`, `CHM_PROXY_AUTH_SECRET`,
`CHM_FEATURE_POSTGRES_SOURCE`, health-alert and agent-conversation store settings.

### ✨ Highlights since v0.2

#### Framework & platform
- TanStack Start + Vite + React 19; TanStack Query replaces SWR; Cloudflare Workers and Docker/Node from one source (no OpenNext).
- Static prerender for 75+ pages; immutable `/assets/*` cache; hidden-tab polling pause; query cache in localStorage.
- shadcn/ui migration from Radix UI to Base UI.

#### chmonitor Cloud (SaaS)
- Hosted product at [dash.chmonitor.dev](https://dash.chmonitor.dev): public demo, Clerk auth, per-user connections, Polar billing (Free / Pro / Max / Enterprise).
- One-switch `CHM_DEPLOYMENT_MODE=oss|cloud`; OSS stays full-featured by default.

#### Monitoring surfaces
- **Postgres** as a monitored source (beta) — `pg_stat_statements` / `pg_stat_activity`, engine-aware menu, `?pg=` routing.
- **PeerDB** CDC views: mirrors, topology, snapshot progress, fleet lag, slot health.
- **Traffic / ingestion** page: compressed vs uncompressed metrics, PeerDB section, insert performance, merge volume.
- **Cluster topology** SVG on `/clusters`; severity-tiered **Health** page; year heatmap on Overview.
- New system-table views: Kafka/RabbitMQ consumers, async inserts, part log, query metric log, errors, blob storage, moves, dropped tables, warnings, replicated fetches, and more.
- Table **and** card layouts for all data pages; command palette; pinable menu favorites.

#### AI, advisor & MCP
- AI agent on Vercel AI SDK (30+ tools), conversation storage, findings, workflows, page-context chips, model picker.
- AI Insights engine with dismissible findings; statistical anomaly baselines.
- Query Insights (slow-query patterns) with percentiles and drill-down.
- Advisors (recommend-only): query tuning, MV/projection designer, capacity/TTL, cost estimator, auto fine-tune.
- MCP at `/api/mcp` with OAuth or `chm_` API keys; rate limits; registry install.

#### Alerting & ops
- Rule engine (built-in + custom/compound), ACK/resolution, maintenance windows, quiet hours, hysteresis.
- Channels: webhook, Telegram, Slack, email, Opsgenie, PagerDuty, Teams, Google Chat, ntfy, Pushover, Twilio SMS.
- Scheduled health reports + PDF export; cloud-hooks worker for ops notifications.

#### Auth, security & deploy
- Pluggable auth: `none` | `clerk` | `proxy` | `trusted`; always-on API key layer.
- Fleet-wide rate limiting; hardened SQL guards; sanitized errors; Sentry (opt-in); Prometheus/OTEL hooks.
- Helm chart, one-click Railway/Render/Fly, `chm diagnose` CLI + install script.

### ✨ Features (since v0.2.16)

* **blog:** add 8 SEO posts from GSC keyword expansion ([#2849](https://github.com/chmonitor/chmonitor/issues/2849)) ([9c3edfb](https://github.com/chmonitor/chmonitor/commit/9c3edfb92233549ed5b855baa6436407d2695de4))
* **landing:** add explicit auto/system theme mode with 3-state toggle ([#2843](https://github.com/chmonitor/chmonitor/issues/2843)) ([1999ecb](https://github.com/chmonitor/chmonitor/commit/1999ecb298fb83a36be3b19e4131212008d60f59))
* **mcp:** upgrade to @modelcontextprotocol/server v2 (2026-07-28 protocol) ([#2842](https://github.com/chmonitor/chmonitor/issues/2842)) ([f231318](https://github.com/chmonitor/chmonitor/commit/f2313183be21945f15520362f1f8ebc1364dcf26))

### 🐛 Bug Fixes (since v0.2.16)

* add clipboard fallback for unsupported environments ([e49630d](https://github.com/chmonitor/chmonitor/commit/e49630d9bc7d8ffd1d211359a47030939f5e488f))

### 🤖 Migrate with an AI assistant

Paste your config into any AI assistant with the prompt in
[`.github/release-migration-prompt.md`](.github/release-migration-prompt.md)
(also in the [README](README.md#upgrading-to-v03) and every breaking-change
GitHub Release).

## [0.2.16](https://github.com/chmonitor/chmonitor/compare/v0.2.15...v0.2.16) (2026-07-30)


### ✨ Features

* add centered logo to README ([f74d754](https://github.com/chmonitor/chmonitor/commit/f74d754e21d8f2f4937938fae0406e3cb41bad12))
* **advisor:** auto fine-tune engine — schema + settings tuning suggestions ([#2771](https://github.com/chmonitor/chmonitor/issues/2771)) ([a3eb48f](https://github.com/chmonitor/chmonitor/commit/a3eb48fb0314b1ae5365b6f39ed1d453f4ee7a49))
* **agent:** add estimate_mutation_impact tool for DDL mutation impact dry-run ([#2773](https://github.com/chmonitor/chmonitor/issues/2773)) ([39126f3](https://github.com/chmonitor/chmonitor/commit/39126f30de901a792ce4242f53983ca3bfa21906))
* **agent:** conversation rail, ChartCard visualization, unified surfaces ([#2811](https://github.com/chmonitor/chmonitor/issues/2811)) ([#2822](https://github.com/chmonitor/chmonitor/issues/2822)) ([da67092](https://github.com/chmonitor/chmonitor/commit/da670925576eecb36fb22e9bb63e6b2cbbf927b0))
* **agent:** redesign agent page — welcome, composer, thread polish, token colors ([#2811](https://github.com/chmonitor/chmonitor/issues/2811)) ([#2819](https://github.com/chmonitor/chmonitor/issues/2819)) ([57acfec](https://github.com/chmonitor/chmonitor/commit/57acfecf33e29a2cba0177a2f84fbf1779bdedc0))
* **alerts:** deliver alert.fired/alert.resolved to instance-scoped webhook subscriptions ([#2737](https://github.com/chmonitor/chmonitor/issues/2737)) ([6e6df3b](https://github.com/chmonitor/chmonitor/commit/6e6df3b33f0a4980e94bbf9bf3c31512a7f1d359))
* **alerts:** Google Chat delivery channel ([#2660](https://github.com/chmonitor/chmonitor/issues/2660)) ([#2723](https://github.com/chmonitor/chmonitor/issues/2723)) ([bfc34ae](https://github.com/chmonitor/chmonitor/commit/bfc34ae0f5c8e866c38450d92cc14956a08e23aa))
* **alerts:** hysteresis + transition-based delivery (anti-flap) ([#2775](https://github.com/chmonitor/chmonitor/issues/2775)) ([3843ca8](https://github.com/chmonitor/chmonitor/commit/3843ca8c69f8482c7476a1614a1926f85528435a))
* **alerts:** Microsoft Teams delivery channel ([#2688](https://github.com/chmonitor/chmonitor/issues/2688)) ([960b49a](https://github.com/chmonitor/chmonitor/commit/960b49a3ee2947ebdc26534659a5ffb7878a3ce0)), closes [#2658](https://github.com/chmonitor/chmonitor/issues/2658)
* **alerts:** ntfy delivery channel ([#2681](https://github.com/chmonitor/chmonitor/issues/2681)) ([c3e9108](https://github.com/chmonitor/chmonitor/commit/c3e9108d8b81cc521b7e7a1ef8d3a7b7ec89a97a)), closes [#2657](https://github.com/chmonitor/chmonitor/issues/2657)
* **alerts:** per-URL adapter bodies in webhook dispatch ([#2671](https://github.com/chmonitor/chmonitor/issues/2671)) ([7557357](https://github.com/chmonitor/chmonitor/commit/7557357a446f6ae3b2072f54be64a6cb1eb57124)), closes [#2656](https://github.com/chmonitor/chmonitor/issues/2656)
* **alerts:** Pushover delivery channel ([#2659](https://github.com/chmonitor/chmonitor/issues/2659)) ([#2735](https://github.com/chmonitor/chmonitor/issues/2735)) ([bdbcbe7](https://github.com/chmonitor/chmonitor/commit/bdbcbe7f1344f4382dca857748ae4cdd87b03f51))
* **alerts:** quiet hours — recurring time-of-day silence windows ([#2700](https://github.com/chmonitor/chmonitor/issues/2700)) ([c35d89e](https://github.com/chmonitor/chmonitor/commit/c35d89eadb94104c5b2b0dbe363401e9fd99dfb5))
* **alerts:** smart auto-suggest alert rules from live cluster behavior ([#2674](https://github.com/chmonitor/chmonitor/issues/2674)) ([885418c](https://github.com/chmonitor/chmonitor/commit/885418c2f73e5b16ac38f8276cbf55371d62000e)), closes [#2667](https://github.com/chmonitor/chmonitor/issues/2667)
* **alerts:** Twilio SMS delivery channel ([#2668](https://github.com/chmonitor/chmonitor/issues/2668)) ([#2734](https://github.com/chmonitor/chmonitor/issues/2734)) ([aa6d7cd](https://github.com/chmonitor/chmonitor/commit/aa6d7cd04328079422c28975cf71b8404e11ebbf))
* **alerts:** wire the Telegram alert channel end-to-end ([#2670](https://github.com/chmonitor/chmonitor/issues/2670)) ([cac53ab](https://github.com/chmonitor/chmonitor/commit/cac53ab8035163d90809a68ce1d41dbea1bd7063)), closes [#2655](https://github.com/chmonitor/chmonitor/issues/2655)
* **billing:** $199 Fleet mid-anchor tier behind experiment flag ([#2381](https://github.com/chmonitor/chmonitor/issues/2381)) ([#2637](https://github.com/chmonitor/chmonitor/issues/2637)) ([ac5dcd0](https://github.com/chmonitor/chmonitor/commit/ac5dcd05af17d56cb813180e087365562c0c0999))
* **billing:** BYOK model API key for AI advisor ([#2380](https://github.com/chmonitor/chmonitor/issues/2380)) ([#2638](https://github.com/chmonitor/chmonitor/issues/2638)) ([9a7d684](https://github.com/chmonitor/chmonitor/commit/9a7d684acfc3988095c965c6e3fcb6cc4a19205d))
* **billing:** count detected replicas as 0.5 billable host ([#2636](https://github.com/chmonitor/chmonitor/issues/2636)) ([cc5ad97](https://github.com/chmonitor/chmonitor/commit/cc5ad97a168c0a9610c313b517cf7a374fd3f2cc))
* **billing:** prefill checkout email + payment funnel events ([#2835](https://github.com/chmonitor/chmonitor/issues/2835)) ([af9e141](https://github.com/chmonitor/chmonitor/commit/af9e141ebad1aeb89ecfd2368201d7109dba30ea))
* **ci:** clear per-component release PR titles ([#2832](https://github.com/chmonitor/chmonitor/issues/2832)) ([ae59981](https://github.com/chmonitor/chmonitor/commit/ae59981c313e10b7ca99d384d26d4373841450a3))
* **ci:** multi-component release-please — dashboard, CLI, helm chart ([#2827](https://github.com/chmonitor/chmonitor/issues/2827)) ([b59c519](https://github.com/chmonitor/chmonitor/commit/b59c51993441862b3ccaa1a47364ae66e0fed037))
* **cli:** chm update — self-update from GitHub releases ([#2831](https://github.com/chmonitor/chmonitor/issues/2831)) ([ee6178b](https://github.com/chmonitor/chmonitor/commit/ee6178b426e67ec42280a5f7bcd4471a2068be89))
* **cli:** one-line install script + crates.io-ready metadata ([#2699](https://github.com/chmonitor/chmonitor/issues/2699)) ([#2731](https://github.com/chmonitor/chmonitor/issues/2731)) ([347f6a7](https://github.com/chmonitor/chmonitor/commit/347f6a7ded02719893da69e0511fce7358007118))
* **cli:** publish ch-monitor-cli to crates.io with a chm binary ([#2745](https://github.com/chmonitor/chmonitor/issues/2745)) ([a04c665](https://github.com/chmonitor/chmonitor/commit/a04c665add92fdd4cd131d7bae0f07a495b48b99)), closes [#2699](https://github.com/chmonitor/chmonitor/issues/2699)
* **cli:** serve installer from chmonitor.dev/install.sh ([#2826](https://github.com/chmonitor/chmonitor/issues/2826)) ([8c2122e](https://github.com/chmonitor/chmonitor/commit/8c2122e030773ae13d648958c6dd756977110780))
* **cloud-hooks:** DAU/MAU, weekly report, and new-issue Telegram alerts ([#2836](https://github.com/chmonitor/chmonitor/issues/2836)) ([78b8c14](https://github.com/chmonitor/chmonitor/commit/78b8c14ddc925c762967301de41a581922162cfe))
* **cloud-hooks:** outage escalation, error spikes, DAU anomaly + fix dropped alerts ([#2837](https://github.com/chmonitor/chmonitor/issues/2837)) ([0edaf8f](https://github.com/chmonitor/chmonitor/commit/0edaf8f4fadddb7f04ecd2025ad05b7d1c8fc003))
* **command-palette:** databases/tables, recent items, quick actions ([#2776](https://github.com/chmonitor/chmonitor/issues/2776)) ([e5c89b4](https://github.com/chmonitor/chmonitor/commit/e5c89b40ac11550ab669375592f64c64dd835568)), closes [#2768](https://github.com/chmonitor/chmonitor/issues/2768)
* **design:** illustration system — empty states, chart errors, connection panel ([#2806](https://github.com/chmonitor/chmonitor/issues/2806)) ([#2817](https://github.com/chmonitor/chmonitor/issues/2817)) ([258f826](https://github.com/chmonitor/chmonitor/commit/258f826e938f18aa56275bb43b339b62d61f7c8a))
* **health:** dedicated Alert Settings page ([#2758](https://github.com/chmonitor/chmonitor/issues/2758)) ([f416b0f](https://github.com/chmonitor/chmonitor/commit/f416b0fdb8dec17f572bdce4a18f4f27ba5e4e74))
* **health:** group sweep alerts into per-target digests ([#2663](https://github.com/chmonitor/chmonitor/issues/2663)) ([#2748](https://github.com/chmonitor/chmonitor/issues/2748)) ([f0c0c3a](https://github.com/chmonitor/chmonitor/commit/f0c0c3a5b28ce5a184c28c15f07f3020da9dd692))
* **health:** health settings page + bento alert-settings hero ([#2759](https://github.com/chmonitor/chmonitor/issues/2759)) ([ff2483b](https://github.com/chmonitor/chmonitor/commit/ff2483b0cff6ae37c2af612d9f3d4208506afe98))
* **health:** per-channel alert settings — min severity + enable/disable ([#2661](https://github.com/chmonitor/chmonitor/issues/2661)) ([#2746](https://github.com/chmonitor/chmonitor/issues/2746)) ([8401df2](https://github.com/chmonitor/chmonitor/commit/8401df2fcde4aaaba5bf1abdb0bab89efe733ab5))
* **health:** predictive parts-pressure early warning ([#2763](https://github.com/chmonitor/chmonitor/issues/2763)) ([#2772](https://github.com/chmonitor/chmonitor/issues/2772)) ([7f3ec6f](https://github.com/chmonitor/chmonitor/commit/7f3ec6f90020c679bea7178f322d0cb1e7314ece))
* **health:** unified server-persisted alert channel config ([#2747](https://github.com/chmonitor/chmonitor/issues/2747)) ([ba328b8](https://github.com/chmonitor/chmonitor/commit/ba328b8fbb50cb8c2a0171c6e87b822353566f28))
* **inbound-events:** setup dialog + smart-parse + docs; fix page-views gating explanation ([#2740](https://github.com/chmonitor/chmonitor/issues/2740)) ([ee9b144](https://github.com/chmonitor/chmonitor/commit/ee9b144b8f69abafc8b8b3d314c34e5ae885923d))
* **insights:** percentile distributions + errors/hot-tables drill-downs ([#2770](https://github.com/chmonitor/chmonitor/issues/2770)) ([6dfb9af](https://github.com/chmonitor/chmonitor/commit/6dfb9af766b56160d34a5050bd14f45d1572dfb9)), closes [#2762](https://github.com/chmonitor/chmonitor/issues/2762)
* **landing:** frameless hero shot and features list ([#2760](https://github.com/chmonitor/chmonitor/issues/2760)) ([aaa474e](https://github.com/chmonitor/chmonitor/commit/aaa474ebc4bdfe6e4276a5a373a885489e51fafc))
* **landing:** hero bg to top under nav, feature-menu icons, footer tidy ([#2761](https://github.com/chmonitor/chmonitor/issues/2761)) ([763d082](https://github.com/chmonitor/chmonitor/commit/763d0827775c54dcd282d125fc9eee887be0255e))
* **landing:** hero brand backdrop + clean up orphaned hero-bg assets ([#2816](https://github.com/chmonitor/chmonitor/issues/2816)) ([b838db0](https://github.com/chmonitor/chmonitor/commit/b838db019c571754ab122cf37b73b0a0d571b63e))
* **landing:** rework hero — star count in nav, theme toggle in footer ([#2780](https://github.com/chmonitor/chmonitor/issues/2780)) ([1d2b0d2](https://github.com/chmonitor/chmonitor/commit/1d2b0d2a9a4fb3cf2bb37b6ec0384c47e1a704bd))
* **landing:** shadcn-style nav and buttons, detailed feature pages ([#2641](https://github.com/chmonitor/chmonitor/issues/2641)) ([8ba8e87](https://github.com/chmonitor/chmonitor/commit/8ba8e879c99fcf6d6a9858117a7fc3c7b3effc7a))
* **landing:** sticky frameless nav, compact capability grid, comparison rows ([#2755](https://github.com/chmonitor/chmonitor/issues/2755)) ([465408f](https://github.com/chmonitor/chmonitor/commit/465408f232e35f78c7f9bef5e459a01253a92837))
* **landing:** traffic feature page, changelog screenshots, traffic docs presets ([#2750](https://github.com/chmonitor/chmonitor/issues/2750)) ([f2fef37](https://github.com/chmonitor/chmonitor/commit/f2fef37cb2bac2109f4fd562b853770b229f6ec7))
* **landing:** wider features menu, clamp descriptions, add overview and storage pages ([#2643](https://github.com/chmonitor/chmonitor/issues/2643)) ([41cc23f](https://github.com/chmonitor/chmonitor/commit/41cc23f8c2580e974aba64aa7eb437c46acf09cd))
* **mcp:** rate-limit the standalone MCP worker ([#2742](https://github.com/chmonitor/chmonitor/issues/2742)) ([5341363](https://github.com/chmonitor/chmonitor/commit/534136397af8733ad935cf3de033cccfef1c99e8)), closes [#2728](https://github.com/chmonitor/chmonitor/issues/2728)
* **menu:** alert settings entry — /health?settings=alerts deep link opens dialog ([#2756](https://github.com/chmonitor/chmonitor/issues/2756)) ([0908b59](https://github.com/chmonitor/chmonitor/commit/0908b59188ed60dbc89bfdd6af63edba2ecfbcfe))
* **menu:** dim metadata-db-dependent menu items when no D1/Postgres configured ([#2812](https://github.com/chmonitor/chmonitor/issues/2812)) ([39701c6](https://github.com/chmonitor/chmonitor/commit/39701c69dfa9c5ff1ca0c5f9a32a41fc0da21271))
* **metrics:** memory & CPU deep-dive charts ([#2766](https://github.com/chmonitor/chmonitor/issues/2766)) ([#2774](https://github.com/chmonitor/chmonitor/issues/2774)) ([e338b1e](https://github.com/chmonitor/chmonitor/commit/e338b1ed1eb2752a1f62fbed41ce2c25bcf9fcb1))
* **nav:** pin favorite menu items (browser-local) ([#2778](https://github.com/chmonitor/chmonitor/issues/2778)) ([4efb966](https://github.com/chmonitor/chmonitor/commit/4efb966b410e9fb8090da3b5cae254ade8e39706))
* **oss:** Postgres and ClickHouse state backends for self-hosted deployments ([#2813](https://github.com/chmonitor/chmonitor/issues/2813)) ([a35f3c7](https://github.com/chmonitor/chmonitor/commit/a35f3c7b72fce5b0e73522222b3a70d27c7b402d))
* **reports:** data-rich redesigned reports with SVG sparklines and fleet report ([#2814](https://github.com/chmonitor/chmonitor/issues/2814)) ([c6db449](https://github.com/chmonitor/chmonitor/commit/c6db449472adc54ad19157506e285e96f3d267e7))
* **reports:** scheduled cluster health reports ([#2783](https://github.com/chmonitor/chmonitor/issues/2783)) ([#2796](https://github.com/chmonitor/chmonitor/issues/2796)) ([1753aa5](https://github.com/chmonitor/chmonitor/commit/1753aa5c58c45a4a5e2a829864e26caefb6d09c1))
* **reports:** scheduled insights reports + PDF export via Browser Rendering ([#2818](https://github.com/chmonitor/chmonitor/issues/2818)) ([7907b74](https://github.com/chmonitor/chmonitor/commit/7907b74b4846010e480a2895fd5338231dd02562))
* **telemetry:** CLI telemetry stream + analytics dashboard ([#2833](https://github.com/chmonitor/chmonitor/issues/2833)) ([b13ca71](https://github.com/chmonitor/chmonitor/commit/b13ca7111dcbaba1179d92407254e39a68df5565))
* **telemetry:** enhance privacy note and add disable-tracking instructions to landing page ([#2739](https://github.com/chmonitor/chmonitor/issues/2739)) ([a231aec](https://github.com/chmonitor/chmonitor/commit/a231aec7e45d021d7554acff35afa903938a2bca))
* **telemetry:** simplify analytics page with dashboard vs CLI tabs ([#2834](https://github.com/chmonitor/chmonitor/issues/2834)) ([51aa174](https://github.com/chmonitor/chmonitor/commit/51aa174a80bd3350408160a60c95b7e2f046ddf7))
* **traffic:** auto-detected PeerDB ingestion section ([#2649](https://github.com/chmonitor/chmonitor/issues/2649)) ([232a13a](https://github.com/chmonitor/chmonitor/commit/232a13aa043c1b997b9910a8d2f8ddb677daa260))
* **traffic:** cluster traffic page with ingestion charts and KPIs ([#2644](https://github.com/chmonitor/chmonitor/issues/2644)) ([ab039a7](https://github.com/chmonitor/chmonitor/commit/ab039a71e8231161e6f0cc923da3c79ccda608a6))
* **traffic:** ingest speed, disk write speed, and PeerDB bytes/performance charts ([#2753](https://github.com/chmonitor/chmonitor/issues/2753)) ([dc313bc](https://github.com/chmonitor/chmonitor/commit/dc313bc9db55033373dc0c50489126c76748d3c5))
* **traffic:** insert performance chart — avg and p95 insert duration ([#2752](https://github.com/chmonitor/chmonitor/issues/2752)) ([c46b436](https://github.com/chmonitor/chmonitor/commit/c46b436c36b0e71ad059765bf9037eef6b02e819))
* **traffic:** merge and data movement volume charts ([#2646](https://github.com/chmonitor/chmonitor/issues/2646)) ([3b593bd](https://github.com/chmonitor/chmonitor/commit/3b593bdcda6f32bf242de69b67d37255c9101ed9))
* **traffic:** p99 latency, legend toggle, zoom dialog grid, density ([#2795](https://github.com/chmonitor/chmonitor/issues/2795)) ([3aae7cd](https://github.com/chmonitor/chmonitor/commit/3aae7cd021f8e3ef4571003a6c1a49cbbde171fc))
* **traffic:** per-table ingestion breakdown and compression ratio ([#2645](https://github.com/chmonitor/chmonitor/issues/2645)) ([c9d3d4f](https://github.com/chmonitor/chmonitor/commit/c9d3d4fb7f461953efd54036fec35ec551f1f592))
* **traffic:** smart-detected replication and distribution section ([#2647](https://github.com/chmonitor/chmonitor/issues/2647)) ([8fce7d1](https://github.com/chmonitor/chmonitor/commit/8fce7d1d894bd01830250b3785466ff4ea980234))
* **traffic:** view settings, presets, and part_log auto-hide ([#2654](https://github.com/chmonitor/chmonitor/issues/2654)) ([b6f0998](https://github.com/chmonitor/chmonitor/commit/b6f09982e8f09e6c3965bb0e7975f8c5cd8cc094))


### 🐛 Bug Fixes

* **a11y:** accessible names for icon-only buttons ([#2711](https://github.com/chmonitor/chmonitor/issues/2711)) ([b0087b3](https://github.com/chmonitor/chmonitor/commit/b0087b33256bd275e4f12473291b11c228c3cbb1))
* **a11y:** ARIA tree semantics + keyboard navigation for database explorer ([#2686](https://github.com/chmonitor/chmonitor/issues/2686)) ([#2736](https://github.com/chmonitor/chmonitor/issues/2736)) ([766a397](https://github.com/chmonitor/chmonitor/commit/766a39712959d57097ac941c82ff26ae476e30f5))
* **api:** remove bogus overflow_mode setting, add any-version fallback + live CI test ([#2651](https://github.com/chmonitor/chmonitor/issues/2651)) ([9c6e2e8](https://github.com/chmonitor/chmonitor/commit/9c6e2e820f44a63e4383cbd1dac4e6c8146c5cce))
* batch of triaged bugs and docs fixes ([#2713](https://github.com/chmonitor/chmonitor/issues/2713)) ([6a3c247](https://github.com/chmonitor/chmonitor/commit/6a3c247ecae544ca6e94ba1400b7dee6a18fad99))
* **blog:** correct future-dated posts and guard latest/llms.txt against them ([#2730](https://github.com/chmonitor/chmonitor/issues/2730)) ([2e4eb7c](https://github.com/chmonitor/chmonitor/commit/2e4eb7cdaff0b1dc0acba1f27a76933107372ef9)), closes [#2697](https://github.com/chmonitor/chmonitor/issues/2697)
* **charts:** reserve close-button space in chart-zoom header ([#2799](https://github.com/chmonitor/chmonitor/issues/2799)) ([27b3405](https://github.com/chmonitor/chmonitor/commit/27b3405e2fb386083b13f232bd7fbc31ad185c4c))
* **cli:** install.sh resolved wrong release tag from single-line JSON ([#2825](https://github.com/chmonitor/chmonitor/issues/2825)) ([ec4bc3f](https://github.com/chmonitor/chmonitor/commit/ec4bc3f81201d10a621eecdacc9589502ced7e5d))
* **cloud-hooks:** add fleet tier to PLAN_RANK ([#2709](https://github.com/chmonitor/chmonitor/issues/2709)) ([#2712](https://github.com/chmonitor/chmonitor/issues/2712)) ([c137a1c](https://github.com/chmonitor/chmonitor/commit/c137a1cb2c9b385420c954ddf1918b15d0530247))
* **cloud-hooks:** break two import cycles flagged by depcruise ([#2838](https://github.com/chmonitor/chmonitor/issues/2838)) ([eff436d](https://github.com/chmonitor/chmonitor/commit/eff436d1167dc678893e13f0f261b4c60d433962))
* **deps:** bump ws, undici, hono, tar, @opentelemetry/core for Dependabot alerts ([#2757](https://github.com/chmonitor/chmonitor/issues/2757)) ([9001e11](https://github.com/chmonitor/chmonitor/commit/9001e115e21427c4a22a99ce047f1c674eb3acfd))
* guard against undefined event.key in keyboard shortcut matching ([#2840](https://github.com/chmonitor/chmonitor/issues/2840)) ([9b3a1db](https://github.com/chmonitor/chmonitor/commit/9b3a1db8f3a38ae8f6396529dda755b66e24dc92))
* **health:** keep the __digest__ sentinel out of channel-config reads; atomic digest buffering ([#2749](https://github.com/chmonitor/chmonitor/issues/2749)) ([4412e49](https://github.com/chmonitor/chmonitor/commit/4412e49d2d516e6b824f67eec6f1e35fbe653ab0))
* **health:** settings dialog sizing and tab overflow ([#2653](https://github.com/chmonitor/chmonitor/issues/2653)) ([a5d7524](https://github.com/chmonitor/chmonitor/commit/a5d75247ad342620bfb2b4834b3c009f1e60a771))
* **health:** surface the real error in failed mutation toasts ([#2687](https://github.com/chmonitor/chmonitor/issues/2687)) ([#2732](https://github.com/chmonitor/chmonitor/issues/2732)) ([e78043f](https://github.com/chmonitor/chmonitor/commit/e78043f270b9b72da021fba4bcb99a66c2f3a719))
* **insights:** scrollable, wider detail dialog for high-content findings ([#2798](https://github.com/chmonitor/chmonitor/issues/2798)) ([3ad48e7](https://github.com/chmonitor/chmonitor/commit/3ad48e747ec6dab600bb56c572398311489861e0))
* **landing:** deduplicate version badges in changelog band ([#2738](https://github.com/chmonitor/chmonitor/issues/2738)) ([32c154b](https://github.com/chmonitor/chmonitor/commit/32c154b321e16f586873e10de77c5d73ba19d701))
* **landing:** footer theme toggle not working ([#2781](https://github.com/chmonitor/chmonitor/issues/2781)) ([51f12a9](https://github.com/chmonitor/chmonitor/commit/51f12a939e5b4b65ff2795d1bae594853a1d85f8))
* **landing:** frameless with-bg feature heroes, borderless gallery, section heading spacing ([#2754](https://github.com/chmonitor/chmonitor/issues/2754)) ([62d843d](https://github.com/chmonitor/chmonitor/commit/62d843d9db305c1f1bff569ce0eb1752f6b177ed))
* **landing:** hero flash, nav polish, more recent releases ([#2741](https://github.com/chmonitor/chmonitor/issues/2741)) ([c87f6bf](https://github.com/chmonitor/chmonitor/commit/c87f6bfee8146f0bea0071fb52a2730c551ba9a1))
* **mcp-server:** add read-only tool annotations to all tools ([#2703](https://github.com/chmonitor/chmonitor/issues/2703)) ([#2724](https://github.com/chmonitor/chmonitor/issues/2724)) ([53b47c8](https://github.com/chmonitor/chmonitor/commit/53b47c85a28229fd8603772870da862295520201))
* **mcp-server:** cap get_running_queries rows with a limit param ([#2705](https://github.com/chmonitor/chmonitor/issues/2705)) ([#2722](https://github.com/chmonitor/chmonitor/issues/2722)) ([cf138d5](https://github.com/chmonitor/chmonitor/commit/cf138d563e6fccb1a477150130caf5e11187f54f))
* **mcp:** rate-limit /api/mcp with the existing agent limiter ([#2704](https://github.com/chmonitor/chmonitor/issues/2704)) ([#2726](https://github.com/chmonitor/chmonitor/issues/2726)) ([fcf20d5](https://github.com/chmonitor/chmonitor/commit/fcf20d5670ae061e54e6435981ffada7d6c95016))
* **mcp:** resource templates honour multi-host hostId ([#2707](https://github.com/chmonitor/chmonitor/issues/2707)) ([#2725](https://github.com/chmonitor/chmonitor/issues/2725)) ([8437b6e](https://github.com/chmonitor/chmonitor/commit/8437b6ea97c49f0726d67a3246430cda21e95609))
* only bump helm chart version when chart code changes, use latest image tag ([fa2a196](https://github.com/chmonitor/chmonitor/commit/fa2a196445aa38753c13fa1c85afa09dcd0f0daa))
* **pricing:** disclose beta-wide feature unlock on the landing pricing page ([#2744](https://github.com/chmonitor/chmonitor/issues/2744)) ([5bc6aec](https://github.com/chmonitor/chmonitor/commit/5bc6aecec103fcb8c485bf0bd71bc5e3b0c43825)), closes [#2678](https://github.com/chmonitor/chmonitor/issues/2678)
* **review:** post-merge review fixes — PDF plan gate, error handling, keys, radius ([#2821](https://github.com/chmonitor/chmonitor/issues/2821)) ([b213579](https://github.com/chmonitor/chmonitor/commit/b213579e67f9d0ebbf38a9f23df0abf88883f808))
* **traffic:** responsive KPI strip — 4 columns only at lg, truncate values ([#2751](https://github.com/chmonitor/chmonitor/issues/2751)) ([20a594b](https://github.com/chmonitor/chmonitor/commit/20a594b5dfc6ff3890f674248f54c942a2f67ec4))
* **traffic:** review findings — host routing and undefined chart tokens ([#2650](https://github.com/chmonitor/chmonitor/issues/2650)) ([d81cb53](https://github.com/chmonitor/chmonitor/commit/d81cb5398dbd1174125b39ee7b81ab84864b7517))
* **ui:** pin icon sizing, host switcher spacing, settings redesign ([#2797](https://github.com/chmonitor/chmonitor/issues/2797)) ([d428fb6](https://github.com/chmonitor/chmonitor/commit/d428fb6339d82b4e64934b97d6466e06ada65581))
* **ux:** confirmations for destructive Health/SQL-console actions ([#2682](https://github.com/chmonitor/chmonitor/issues/2682)) ([#2719](https://github.com/chmonitor/chmonitor/issues/2719)) ([66a4994](https://github.com/chmonitor/chmonitor/commit/66a4994923ab4af1e08d6e192a3850738d1f20f8))


### ♻️ Refactoring

* **landing:** cohere theme toggle into Base + ThemeToggle ([#2782](https://github.com/chmonitor/chmonitor/issues/2782)) ([749ac3a](https://github.com/chmonitor/chmonitor/commit/749ac3a08b82e65a9a244e503d1b6251b6e441a3))
* **landing:** compact rhythm, consistent radii and section padding ([#2639](https://github.com/chmonitor/chmonitor/issues/2639)) ([0e5de85](https://github.com/chmonitor/chmonitor/commit/0e5de8509559700916362f194b0a55f9e48866f6))
* **landing:** redesign changelog band, drop feature-index section ([#2640](https://github.com/chmonitor/chmonitor/issues/2640)) ([f5c6472](https://github.com/chmonitor/chmonitor/commit/f5c647231384c00f8908d406a7b520381a436368))

## [0.2.15](https://github.com/chmonitor/chmonitor/compare/v0.2.14...v0.2.15) (2026-07-12)


### ✨ Features

* **advisor:** pick a query from quick examples or filtered history ([#2608](https://github.com/chmonitor/chmonitor/issues/2608)) ([1714484](https://github.com/chmonitor/chmonitor/commit/171448450533c969bdd80afd48b0cfc40cc90447))
* **agent:** page-context chip + dockable panel for the floating widget ([#2587](https://github.com/chmonitor/chmonitor/issues/2587)) ([4284452](https://github.com/chmonitor/chmonitor/commit/4284452fb27f2162252e87dbcf7eeca38b7a922f))
* **agent:** postgres cross-source tools (phase 4) ([#2573](https://github.com/chmonitor/chmonitor/issues/2573)) ([50c0630](https://github.com/chmonitor/chmonitor/commit/50c06300ed2cfe01f2d061744c3a89f99373a651))
* **assets:** AI Insights screenshots across landing, docs and blog ([#2603](https://github.com/chmonitor/chmonitor/issues/2603)) ([8ca1946](https://github.com/chmonitor/chmonitor/commit/8ca1946814fe76da12f0060ce179561bd29f9e24))
* **assets:** cluster topology screenshot on landing and docs ([#2609](https://github.com/chmonitor/chmonitor/issues/2609)) ([bb10893](https://github.com/chmonitor/chmonitor/commit/bb10893f135b56002c8dcf3251a9bf28fbd569ac))
* **assets:** PeerDB + Postgres screenshots across landing, docs and blog ([#2605](https://github.com/chmonitor/chmonitor/issues/2605)) ([d8f6396](https://github.com/chmonitor/chmonitor/commit/d8f639669e9e92e4dd5515fc6da727e065c17100))
* **assets:** shared image library, v0.3 release notes, landing capability grid ([#2598](https://github.com/chmonitor/chmonitor/issues/2598)) ([fd3c80e](https://github.com/chmonitor/chmonitor/commit/fd3c80ec81784d5ee5909b6a4335277adc434be4))
* **billing:** $0 Free plan via Polar + subscription gate before first host ([#2600](https://github.com/chmonitor/chmonitor/issues/2600)) ([109ebf3](https://github.com/chmonitor/chmonitor/commit/109ebf33ec5fa3232d18e856b6f37b7129eee4dc))
* **blog:** category-card homepage + landing brand accents ([#2565](https://github.com/chmonitor/chmonitor/issues/2565)) ([834bb90](https://github.com/chmonitor/chmonitor/commit/834bb907121f388f04959f6cb33e4d5aea0a80b4))
* **blog:** marketing posts, category pages, llms.txt, equal-height cards ([#2568](https://github.com/chmonitor/chmonitor/issues/2568)) ([9c65bc0](https://github.com/chmonitor/chmonitor/commit/9c65bc022325847b75078361361949663f7df054))
* **brand:** rename mark assets to logo-chmonitor* and add circle avatars ([#2629](https://github.com/chmonitor/chmonitor/issues/2629)) ([3305da0](https://github.com/chmonitor/chmonitor/commit/3305da0e593bc26f37cb9abbf9bd7f646addef8b))
* **cloud-hooks:** Clerk lifecycle events + richer Polar notifications + daily digest ([#2619](https://github.com/chmonitor/chmonitor/issues/2619)) ([de5dfe5](https://github.com/chmonitor/chmonitor/commit/de5dfe541530e9b457a016e9df8c5cfa11b0cbbe))
* **cloud-hooks:** full-surface probes + Cloudflare exception → GitHub issues ([#2613](https://github.com/chmonitor/chmonitor/issues/2613)) ([4b3ff0a](https://github.com/chmonitor/chmonitor/commit/4b3ff0aa3383ca42fdd5b4084b210be60a8f138f))
* **cloud-hooks:** GitHub App auth for exception issues ([#2618](https://github.com/chmonitor/chmonitor/issues/2618)) ([4d2f5bc](https://github.com/chmonitor/chmonitor/commit/4d2f5bc6bbcd5353b379b36dd5fc77cde5ba530a))
* **cloud:** dedicated hooks worker for Polar webhooks + ops notifications ([#2606](https://github.com/chmonitor/chmonitor/issues/2606)) ([2c00e94](https://github.com/chmonitor/chmonitor/commit/2c00e946fb77519c4e0b413f6dab3c26ce89b177))
* **cloud:** enable Postgres source (beta) by default on cloud ([#2590](https://github.com/chmonitor/chmonitor/issues/2590)) ([0c4335e](https://github.com/chmonitor/chmonitor/commit/0c4335e3e75d7a4956673d42b68268b06d7c31ff))
* **fleet:** grid/table view toggle + cross-host comparison table ([#2585](https://github.com/chmonitor/chmonitor/issues/2585)) ([b7ef375](https://github.com/chmonitor/chmonitor/commit/b7ef375b8e0ca86ea7f9ff0c8b2f56b1ec7596aa))
* **helm:** add CRON_SECRET + K8s CronJob resources for Node/K8s cron parity ([#2305](https://github.com/chmonitor/chmonitor/issues/2305) PR4) ([#2633](https://github.com/chmonitor/chmonitor/issues/2633)) ([7668881](https://github.com/chmonitor/chmonitor/commit/7668881064c871675c71ccf746b2f9f3df4819b0))
* **insights:** clickable findings open a detail dialog with explanatory charts ([#2607](https://github.com/chmonitor/chmonitor/issues/2607)) ([ba987aa](https://github.com/chmonitor/chmonitor/commit/ba987aad92ac81c4adc1812af18efe8e370a0742))
* **insights:** postgres-aware insights + agent tooling ([#2580](https://github.com/chmonitor/chmonitor/issues/2580)) ([4ba6988](https://github.com/chmonitor/chmonitor/commit/4ba6988ea04b6c3b45ce2e2535b6813bbab69ab2))
* **landing:** compact hero + with-bg screenshots for feature sections ([56740e9](https://github.com/chmonitor/chmonitor/commit/56740e94b6d6c93165bf00d3320091a3d179882b))
* **landing:** editorial restyle, bigger screenshots, fix theme-toggle ring ([#2567](https://github.com/chmonitor/chmonitor/issues/2567)) ([809b2af](https://github.com/chmonitor/chmonitor/commit/809b2af1a716c5e8b1923004d0d16390a4c79c64))
* **landing:** rotate overview hero between two with-background screenshots ([#2627](https://github.com/chmonitor/chmonitor/issues/2627)) ([cbec3f9](https://github.com/chmonitor/chmonitor/commit/cbec3f95147de78b54c9657e36c7dff3ed959cb3))
* **peerdb:** per-connection config + bearer auth ([#2593](https://github.com/chmonitor/chmonitor/issues/2593)) ([74fc57a](https://github.com/chmonitor/chmonitor/commit/74fc57abdc2595f80185ddef68fb68a5f677cf8c))
* **peerdb:** richer monitoring views (snapshot, batch history, fleet lag/logs, slot health) ([#2594](https://github.com/chmonitor/chmonitor/issues/2594)) ([7b90bc7](https://github.com/chmonitor/chmonitor/commit/7b90bc7c904257a9fed2c99d8950b1157644e4d3))
* **postgres:** connection type + workers-validated pg connectivity (phase 2) ([#2571](https://github.com/chmonitor/chmonitor/issues/2571)) ([5740a07](https://github.com/chmonitor/chmonitor/commit/5740a071d7f3137ea7ba2e11e6f077fbefc6f9b3))
* **postgres:** phase 1 source-type foundation (engine dimension, flag, postgres-client package) ([#2570](https://github.com/chmonitor/chmonitor/issues/2570)) ([158f2f9](https://github.com/chmonitor/chmonitor/commit/158f2f9727a03ddf3eb1c8c398ccea5f5361359f))
* **postgres:** query insights pages + engine-aware menu (phase 3) ([#2574](https://github.com/chmonitor/chmonitor/issues/2574)) ([df611b7](https://github.com/chmonitor/chmonitor/commit/df611b7d1a3ab113ce3c6412ac929684a150b159))
* **settings:** units, colors, and layout preferences ([#2589](https://github.com/chmonitor/chmonitor/issues/2589)) ([19decbf](https://github.com/chmonitor/chmonitor/commit/19decbf41f5fdd020e657e6cbf81b78393ab37da))
* **setup:** two-engine chooser + engine-aware add-host dialog ([#2578](https://github.com/chmonitor/chmonitor/issues/2578)) ([c3afb3c](https://github.com/chmonitor/chmonitor/commit/c3afb3cf484e5761812fc1074eb2b641dcb098f5))
* **sidebar:** move Billing/Organization/About to footer, exempt /about from first-run gate ([#2577](https://github.com/chmonitor/chmonitor/issues/2577)) ([dadc5e7](https://github.com/chmonitor/chmonitor/commit/dadc5e79480b1be6497c716dc40ad882b3d8d37a))
* **skills:** postgres→clickhouse migration-planning section (PeerDB CDC) ([#2569](https://github.com/chmonitor/chmonitor/issues/2569)) ([1da53d0](https://github.com/chmonitor/chmonitor/commit/1da53d038cd741f118f7c578b6e1ff325c7a1da5)), closes [#2452](https://github.com/chmonitor/chmonitor/issues/2452)
* **tooling:** unified worker deploy script (vars + secrets from .env) ([#2614](https://github.com/chmonitor/chmonitor/issues/2614)) ([27760af](https://github.com/chmonitor/chmonitor/commit/27760af78b6185b64405edc2275bf6dc6306fbbf))


### 🐛 Bug Fixes

* **agents:** agent chat, health settings, and running-queries fixes ([914d279](https://github.com/chmonitor/chmonitor/commit/914d279ff9b31514ca575e7a25414bd11b6d3949))
* **agents:** model picker overflow + search, opaque conversations button, billing card ([#2623](https://github.com/chmonitor/chmonitor/issues/2623)) ([a218214](https://github.com/chmonitor/chmonitor/commit/a218214ad0ff86be77e43e111400f9458ea2cb51))
* **api:** disable query cache when the table row-cap sets a non-throw overflow mode ([#2597](https://github.com/chmonitor/chmonitor/issues/2597)) ([2d962f2](https://github.com/chmonitor/chmonitor/commit/2d962f2b0679692bf5fab7086ba53eca7529902b))
* **blog:** un-squash post images, widen them past the text column ([#2625](https://github.com/chmonitor/chmonitor/issues/2625)) ([e52924d](https://github.com/chmonitor/chmonitor/commit/e52924d2f226d9e1421d7606d6951661b78e9c6b))
* **brand:** generate logo SVGs for blog and docs apps ([#2631](https://github.com/chmonitor/chmonitor/issues/2631)) ([3ca2575](https://github.com/chmonitor/chmonitor/commit/3ca2575844046cffb96cd9a4573972fd99cc7b89))
* **brand:** resolve docs smoke crawl 404 error and fix avatar scaling ([#2630](https://github.com/chmonitor/chmonitor/issues/2630)) ([fe6c7c8](https://github.com/chmonitor/chmonitor/commit/fe6c7c8c9d351f0f77854c30de80893fd0c16167))
* **cloud-hooks:** break exceptions↔github-app import cycle ([#2621](https://github.com/chmonitor/chmonitor/issues/2621)) ([c023f83](https://github.com/chmonitor/chmonitor/commit/c023f839b281cca2ac2a4874fe46b29e06099457))
* **connections:** make add-host dialog scrollable on small screens ([#2583](https://github.com/chmonitor/chmonitor/issues/2583)) ([3c31814](https://github.com/chmonitor/chmonitor/commit/3c318141af0dd6864a3da696aa7f970eba7ac3cb))
* **dashboard:** fix query tables Actions width, colspan, and add query highlighting ([#2632](https://github.com/chmonitor/chmonitor/issues/2632)) ([9a06a86](https://github.com/chmonitor/chmonitor/commit/9a06a86536bf9c47665bb63739afba3f0663d28a))
* **dashboard:** resolve running queries alignment and responsiveness ([#2628](https://github.com/chmonitor/chmonitor/issues/2628)) ([75812e6](https://github.com/chmonitor/chmonitor/commit/75812e60e89430de6623350257f2d10eb7961ebb))
* **docs:** HTTP readiness poll + 120s cap for smoke-crawl server start ([#2595](https://github.com/chmonitor/chmonitor/issues/2595)) ([32122ce](https://github.com/chmonitor/chmonitor/commit/32122ce1b22cc41e79bee0f3958052b0d307882f))
* **docs:** TypeTable prop crash + build-time render-crash detection ([#2592](https://github.com/chmonitor/chmonitor/issues/2592)) ([7bf2c16](https://github.com/chmonitor/chmonitor/commit/7bf2c1679f30dbfdec0d3b43a6670a914555f2d7))
* **insights:** restore severity accent left border on insight cards ([#2624](https://github.com/chmonitor/chmonitor/issues/2624)) ([ea3aabd](https://github.com/chmonitor/chmonitor/commit/ea3aabdc97abbe8a43e1b42f78310368689ebc68))
* **insights:** restore severity accent left border on insight cards ([#2626](https://github.com/chmonitor/chmonitor/issues/2626)) ([b2eb8e1](https://github.com/chmonitor/chmonitor/commit/b2eb8e1a072b6b7db50912333bd71beaecdac611))
* **landing:** footer changelog link to real release anchor ([#2622](https://github.com/chmonitor/chmonitor/issues/2622)) ([1afabc5](https://github.com/chmonitor/chmonitor/commit/1afabc55689c13926bd0e84fd39e94afb34c9843))
* **layout:** hide header controls scrollbar on narrow viewports ([#2586](https://github.com/chmonitor/chmonitor/issues/2586)) ([4417164](https://github.com/chmonitor/chmonitor/commit/44171646911d84fb07fbf454bdbf80524ece7cd7))
* **oss:** agent stream errors, tables 500, billing 401 spam on self-hosted ([#2617](https://github.com/chmonitor/chmonitor/issues/2617)) ([64ddab2](https://github.com/chmonitor/chmonitor/commit/64ddab21ad7878f12a466d99aa9be9fdbee5c203))
* **peerdb:** load page-level metrics without row expansion ([#2602](https://github.com/chmonitor/chmonitor/issues/2602)) ([18bebca](https://github.com/chmonitor/chmonitor/commit/18bebcaa9dca4e214c7dc9e845823bace27ef532))
* **postgres:** resolve pg from app root in the node/Docker build ([#2572](https://github.com/chmonitor/chmonitor/issues/2572)) ([020c0b9](https://github.com/chmonitor/chmonitor/commit/020c0b9e7ca798b5801ce0cb1eadada5a5638af7))
* **queries:** running-queries empty on ClickHouse 26.3 ([#2610](https://github.com/chmonitor/chmonitor/issues/2610)) ([af5aaf2](https://github.com/chmonitor/chmonitor/commit/af5aaf26dcc14da93f1200610f000d797986de49))
* **running-queries:** keep toolbar visible when no queries are running ([#2604](https://github.com/chmonitor/chmonitor/issues/2604)) ([2ef24b9](https://github.com/chmonitor/chmonitor/commit/2ef24b925e323be434a3bc87c46e86979cd2d7bf))
* **sidebar:** footer links as 2-col grid to save vertical space ([#2591](https://github.com/chmonitor/chmonitor/issues/2591)) ([e7f64be](https://github.com/chmonitor/chmonitor/commit/e7f64be1fa2d404015ecc6f1eb34daefff4bd152))
* **sidebar:** uniform footer row spacing, drop duplicate View plans link ([#2581](https://github.com/chmonitor/chmonitor/issues/2581)) ([0e676af](https://github.com/chmonitor/chmonitor/commit/0e676afd0f71624840b351246d3051a17967c8a2))
* **tooling:** remove redundant paths mapping breaking billing-webhook-core rootDir ([#2612](https://github.com/chmonitor/chmonitor/issues/2612)) ([ead7879](https://github.com/chmonitor/chmonitor/commit/ead787980b2df977417602f6a33254f989108192))
* **ui:** restore dropdown item handlers broken by Base UI migration ([#2588](https://github.com/chmonitor/chmonitor/issues/2588)) ([12c127b](https://github.com/chmonitor/chmonitor/commit/12c127b595c31379890c8c7659e01d91bc454859))
* **ui:** symmetric breadcrumb separator + unified sidebar footer rows ([#2584](https://github.com/chmonitor/chmonitor/issues/2584)) ([c54db44](https://github.com/chmonitor/chmonitor/commit/c54db44532c5b4eb070a9ecca7f2a3c5e83d704c))

## [0.2.14](https://github.com/chmonitor/chmonitor/compare/v0.2.13...v0.2.14) (2026-07-10)


### ✨ Features

* **agent:** add anti-sycophancy instruction and eval case ([#2459](https://github.com/chmonitor/chmonitor/issues/2459)) ([3e5afbe](https://github.com/chmonitor/chmonitor/commit/3e5afbe3df0ff4af05a225cfe30900af810240b3))
* **agent:** implement AI agent discovery standards and fix E2E test ([#2413](https://github.com/chmonitor/chmonitor/issues/2413)) ([082ce26](https://github.com/chmonitor/chmonitor/commit/082ce26c80f3113abad6bee28ee9365e9f8f5ae3))
* **agent:** pass current dashboard page as context to the chat agent ([#2561](https://github.com/chmonitor/chmonitor/issues/2561)) ([5405e7d](https://github.com/chmonitor/chmonitor/commit/5405e7da9578f995d63b4d9be9bfc2078f5be75f)), closes [#2457](https://github.com/chmonitor/chmonitor/issues/2457)
* **analytics:** complete M1 funnel — advisor view, paywall hit, upgrade completed ([#2476](https://github.com/chmonitor/chmonitor/issues/2476)) ([80b6627](https://github.com/chmonitor/chmonitor/commit/80b6627ae9cd2b908da37013e4aaf65c74e7fff3))
* **api:** fleet-wide rate limiting via CF binding with in-memory fallback ([#2559](https://github.com/chmonitor/chmonitor/issues/2559)) ([992bc38](https://github.com/chmonitor/chmonitor/commit/992bc38fe3e89b2b9e8fd3b5fd5dace87aa9624b)), closes [#2500](https://github.com/chmonitor/chmonitor/issues/2500)
* **blog:** add first 8 posts in the 5 min of ClickHouse series ([#2461](https://github.com/chmonitor/chmonitor/issues/2461)) ([18556c3](https://github.com/chmonitor/chmonitor/commit/18556c339d9fe1e0fe142ff4829837225b24d9b4))
* **blog:** category-card homepage + 6 SEO posts ([#2564](https://github.com/chmonitor/chmonitor/issues/2564)) ([fdb6854](https://github.com/chmonitor/chmonitor/commit/fdb685411f66f8ed5efcce241b7e1274268bbed9))
* **blog:** flagship system.query_log slow-query how-to (S2) ([#2458](https://github.com/chmonitor/chmonitor/issues/2458)) ([ee70dbb](https://github.com/chmonitor/chmonitor/commit/ee70dbb7e3b685c474dd57e35cd1829a8176b733)), closes [#2384](https://github.com/chmonitor/chmonitor/issues/2384)
* **cli:** add zero-signup local diagnostics (chm diagnose) ([#2474](https://github.com/chmonitor/chmonitor/issues/2474)) ([2f4ebad](https://github.com/chmonitor/chmonitor/commit/2f4ebad9227f6d62ef9edce9247759b47b4c3015)), closes [#2392](https://github.com/chmonitor/chmonitor/issues/2392)
* **insights:** add percentile selector for average query duration ([#2437](https://github.com/chmonitor/chmonitor/issues/2437)) ([a8fa4f0](https://github.com/chmonitor/chmonitor/commit/a8fa4f0496ea475ee5e06934d25c1b3af8ef5ea0))
* **landing:** add near-ICP database comparison pages (S4) ([#2460](https://github.com/chmonitor/chmonitor/issues/2460)) ([b62dc3d](https://github.com/chmonitor/chmonitor/commit/b62dc3d9124a098118be23fa495e8b0b535c4650))
* **landing:** changelog ship log and interactive hero prompt ([#2417](https://github.com/chmonitor/chmonitor/issues/2417)) ([6a78778](https://github.com/chmonitor/chmonitor/commit/6a78778cf339ff5471634005c0d2b9d780149abc))
* **landing:** redesign homepage with live demo and changelog catalog ([#2415](https://github.com/chmonitor/chmonitor/issues/2415)) ([5a6377c](https://github.com/chmonitor/chmonitor/commit/5a6377cdd09d867fa783f7bd556e508dc9c99004))
* **landing:** x.ai-style dark redesign ([#2550](https://github.com/chmonitor/chmonitor/issues/2550)) ([252e414](https://github.com/chmonitor/chmonitor/commit/252e414a2406520349e2276bc9cd2314360c48a0))
* **mcp:** add registry manifest + one-command install docs ([#2463](https://github.com/chmonitor/chmonitor/issues/2463)) ([9655c8d](https://github.com/chmonitor/chmonitor/commit/9655c8d5f36313cb9180c6464528f6e10f925a72)), closes [#2390](https://github.com/chmonitor/chmonitor/issues/2390)
* **telemetry:** add public /v1/summary endpoint for install counts ([#2426](https://github.com/chmonitor/chmonitor/issues/2426)) ([169a363](https://github.com/chmonitor/chmonitor/commit/169a363096d648dbafd1387ecc771cb1aff49a47))
* **telemetry:** migrate from Analytics Engine to D1-primary ([#2434](https://github.com/chmonitor/chmonitor/issues/2434)) ([093b76f](https://github.com/chmonitor/chmonitor/commit/093b76f89437652c027fd75b6159a8a5277a82a2))
* **telemetry:** redesign UI, track version/place, and fix zoom dialog ([#2431](https://github.com/chmonitor/chmonitor/issues/2431)) ([b5b9617](https://github.com/chmonitor/chmonitor/commit/b5b96175d9a4b2ad361842fb992396868825feef))
* **telemetry:** track clickhouse version of the connected host ([#2427](https://github.com/chmonitor/chmonitor/issues/2427)) ([941befb](https://github.com/chmonitor/chmonitor/commit/941befb8fcfc3999f11361b7b4a42bcd99c98215))


### 🐛 Bug Fixes

* **agent:** cap unbounded results from freeform SQL tools ([#2473](https://github.com/chmonitor/chmonitor/issues/2473)) ([b2f455a](https://github.com/chmonitor/chmonitor/commit/b2f455a7fa7319d07ee0c4235c9c269ab82769e5))
* **agent:** release daily-usage reservation on the onError stream path ([#2557](https://github.com/chmonitor/chmonitor/issues/2557)) ([0dda77a](https://github.com/chmonitor/chmonitor/commit/0dda77a4b4efda8b2baaad50237ac03052bedea9)), closes [#2517](https://github.com/chmonitor/chmonitor/issues/2517)
* **analytics:** stitch upgrade_completed to the browser funnel distinct-id ([#2551](https://github.com/chmonitor/chmonitor/issues/2551)) ([08d57c7](https://github.com/chmonitor/chmonitor/commit/08d57c7b03662e114dc94d276340065d4e240a5c))
* **api:** return sanitized messages instead of raw errors on 500s ([#2555](https://github.com/chmonitor/chmonitor/issues/2555)) ([d70c0d9](https://github.com/chmonitor/chmonitor/commit/d70c0d95a535809fefdc50d05b1d8f59ca325fd2)), closes [#2501](https://github.com/chmonitor/chmonitor/issues/2501)
* **billing:** explicit included-host counts per tier (Pro=1, Max=3) ([#2470](https://github.com/chmonitor/chmonitor/issues/2470)) ([389f612](https://github.com/chmonitor/chmonitor/commit/389f61297d3becc78340ef6277d03a18589f3444)), closes [#2378](https://github.com/chmonitor/chmonitor/issues/2378)
* **billing:** key monthly usage meters to the subscription billing cycle ([#2558](https://github.com/chmonitor/chmonitor/issues/2558)) ([3fd331c](https://github.com/chmonitor/chmonitor/commit/3fd331c53c75419017a672b460ece6b49995ba76))
* **blog:** add missing OG image, cross-link duplicate slow-query posts ([#2532](https://github.com/chmonitor/chmonitor/issues/2532)) ([a33b706](https://github.com/chmonitor/chmonitor/commit/a33b706ca5592de0c74add1711d15287d9477225))
* **bug-handler:** fail closed when BUG_ALLOWED_SENDERS is unset ([#2525](https://github.com/chmonitor/chmonitor/issues/2525)) ([ea30384](https://github.com/chmonitor/chmonitor/commit/ea30384c9bed790013ec9cf8f7d971799382ab0d))
* **charts:** match tooltip breakdown dot colors to series, guard value rendering ([#2538](https://github.com/chmonitor/chmonitor/issues/2538)) ([4173911](https://github.com/chmonitor/chmonitor/commit/4173911f239dc381a7e68188177c9262fb0711b1))
* **clickhouse-client:** distinguish transient probe errors from missing tables ([#2537](https://github.com/chmonitor/chmonitor/issues/2537)) ([2fdbc12](https://github.com/chmonitor/chmonitor/commit/2fdbc12d135e82c34232e26fbd12c74c171ecc7b))
* **cloud:** detect build-time-vs-runtime cloud-mode split-brain ([#2515](https://github.com/chmonitor/chmonitor/issues/2515)) ([#2563](https://github.com/chmonitor/chmonitor/issues/2563)) ([f478d0b](https://github.com/chmonitor/chmonitor/commit/f478d0ba8188e16b352d6583ee4a656da85f89f5))
* **connections:** correct addConnection hostId return and single-flight device key ([#2545](https://github.com/chmonitor/chmonitor/issues/2545)) ([41db760](https://github.com/chmonitor/chmonitor/commit/41db760364dae8c4d36898f0488b6081bd15913d))
* **data-table:** centralize utility column ids, order nullish values in numeric sort ([#2526](https://github.com/chmonitor/chmonitor/issues/2526)) ([0b6fedd](https://github.com/chmonitor/chmonitor/commit/0b6fedda0aeaa6223592edbcd58e61ac2955fbdb)), closes [#2499](https://github.com/chmonitor/chmonitor/issues/2499)
* **docs:** add missing guide pages to sidebar meta ([#2544](https://github.com/chmonitor/chmonitor/issues/2544)) ([9ea8ff3](https://github.com/chmonitor/chmonitor/commit/9ea8ff35e202d0e56bfc68a7ea1f2f95bc69a27e)), closes [#2483](https://github.com/chmonitor/chmonitor/issues/2483)
* **docs:** stop remote image fetch from failing docs build ([#2481](https://github.com/chmonitor/chmonitor/issues/2481)) ([9b3e64c](https://github.com/chmonitor/chmonitor/commit/9b3e64c1cacc0b335cb273f6808efdb81d6563b0)), closes [#2462](https://github.com/chmonitor/chmonitor/issues/2462)
* **insights:** add NaN guards to FastestScanStat and AvgDurationStat ([#2542](https://github.com/chmonitor/chmonitor/issues/2542)) ([7580ef5](https://github.com/chmonitor/chmonitor/commit/7580ef5707b7ea778acb4958a2470bd46b5d52d6)), closes [#2469](https://github.com/chmonitor/chmonitor/issues/2469)
* **insights:** apply percentile to Query Insights total cards and fix avg-duration p95 mapping ([a2a6479](https://github.com/chmonitor/chmonitor/commit/a2a64797c4ee25432a76b1553c22992e485e7c08))
* **insights:** repair percentile SQL, compact empty states, query menu ([#2439](https://github.com/chmonitor/chmonitor/issues/2439)) ([a13e4f4](https://github.com/chmonitor/chmonitor/commit/a13e4f40ca4a0524d31c3776d87af57f7c84c9c7))
* **insights:** wire percentile selector to record-breaker stat cards ([54f9cc8](https://github.com/chmonitor/chmonitor/commit/54f9cc845c459502099656b28451af5c56f05575))
* **landing:** align FAQ, spelling, CTA and alert-channel copy ([#2535](https://github.com/chmonitor/chmonitor/issues/2535)) ([3326db2](https://github.com/chmonitor/chmonitor/commit/3326db238d88cd777fb944ff76ab1a4dd7728404))
* **landing:** curated feature sections and Cursor-style hero ([#2416](https://github.com/chmonitor/chmonitor/issues/2416)) ([4234fc5](https://github.com/chmonitor/chmonitor/commit/4234fc52f73350b60750f5ec567c48cf92ae5e60))
* **landing:** declutter pricing section and round screenshot corners ([#2436](https://github.com/chmonitor/chmonitor/issues/2436)) ([7c7d5e8](https://github.com/chmonitor/chmonitor/commit/7c7d5e8cb01f69990a0e36b125b31c1257259e42))
* **landing:** make pricing page mobile-friendly ([#2444](https://github.com/chmonitor/chmonitor/issues/2444)) ([33bb5e2](https://github.com/chmonitor/chmonitor/commit/33bb5e230412ad3d7d9db659bb6c084b4a5da5c2))
* **landing:** monitoring hero, changelog chips, and dark-mode polish ([#2420](https://github.com/chmonitor/chmonitor/issues/2420)) ([a78506e](https://github.com/chmonitor/chmonitor/commit/a78506ebe47531d0c07727edad8a487fc68e7a04))
* **landing:** point nav feature index to changelog ship-log ([#2423](https://github.com/chmonitor/chmonitor/issues/2423)) ([a5a0f16](https://github.com/chmonitor/chmonitor/commit/a5a0f1623b119e63ca121add7e081a2db2ed367b))
* **landing:** replace interactive hero with static feature list ([#2418](https://github.com/chmonitor/chmonitor/issues/2418)) ([d379319](https://github.com/chmonitor/chmonitor/commit/d37931960843f1029bdf3ceb87d9c81c01d53a58))
* **landing:** restore missing screenshots in dark mode ([#2424](https://github.com/chmonitor/chmonitor/issues/2424)) ([97fe5e7](https://github.com/chmonitor/chmonitor/commit/97fe5e78127e7fe64cc140b9796cb6d3840b3627))
* **landing:** restore mobile nav and tighten responsive layout ([#2442](https://github.com/chmonitor/chmonitor/issues/2442)) ([8d7c40d](https://github.com/chmonitor/chmonitor/commit/8d7c40df9bb9609c2c1eb5db045c965f7134fb95))
* **landing:** static screenshots, health assets, no hover zoom ([#2422](https://github.com/chmonitor/chmonitor/issues/2422)) ([526f03a](https://github.com/chmonitor/chmonitor/commit/526f03ac38d4b9a3f3cd40040e5519668bfb9b81))
* **landing:** stronger hero, drop feature promo, fix screenshot crop ([#2421](https://github.com/chmonitor/chmonitor/issues/2421)) ([9b9629f](https://github.com/chmonitor/chmonitor/commit/9b9629f780c36005ebf1b9bbaea01b64ca6bff7e))
* **landing:** update homepage structure verify for current hero ([#2443](https://github.com/chmonitor/chmonitor/issues/2443)) ([79142da](https://github.com/chmonitor/chmonitor/commit/79142dac02d69a4740e74a5ffeafe07eec8f2fad))
* **mcp-server:** cap unbounded results in list_tables and explore_table_schema ([#2485](https://github.com/chmonitor/chmonitor/issues/2485)) ([03fc7e8](https://github.com/chmonitor/chmonitor/commit/03fc7e8f1dbfc65d8d6dedd85b94b5c4a28c4c9f)), closes [#2475](https://github.com/chmonitor/chmonitor/issues/2475)
* **menu:** preserve href query params in host-prefixed links ([#2533](https://github.com/chmonitor/chmonitor/issues/2533)) ([076cee4](https://github.com/chmonitor/chmonitor/commit/076cee4cf63c867c568559050b8c4e1e70ca957a)), closes [#2496](https://github.com/chmonitor/chmonitor/issues/2496)
* **org:** include pending invitations in seat pre-check ([#2534](https://github.com/chmonitor/chmonitor/issues/2534)) ([0d9ba3f](https://github.com/chmonitor/chmonitor/commit/0d9ba3fedce69f0571bfb2c88810512c5522e80d))
* **prefetch:** align prefetch cache keys with live query keys ([#2524](https://github.com/chmonitor/chmonitor/issues/2524)) ([e90a55f](https://github.com/chmonitor/chmonitor/commit/e90a55f822417125ff33babd600794947a9d050e))
* **query-config:** add missing pct_ companions so BackgroundBar renders ([#2529](https://github.com/chmonitor/chmonitor/issues/2529)) ([3c94ee9](https://github.com/chmonitor/chmonitor/commit/3c94ee937972a7cdf49a3961d4e7ecf77b648265)), closes [#2497](https://github.com/chmonitor/chmonitor/issues/2497)
* **rate-limiter:** bound in-memory bucket store to a fixed cap ([#2547](https://github.com/chmonitor/chmonitor/issues/2547)) ([aa6ee66](https://github.com/chmonitor/chmonitor/commit/aa6ee66eee6855a08254678c89d3fc392b8d50cc))
* **routing:** unify hostId validation across routes ([#2528](https://github.com/chmonitor/chmonitor/issues/2528)) ([63910fd](https://github.com/chmonitor/chmonitor/commit/63910fdb9e609a5b0a34fc0905d43c8de3d23bd6))
* **security:** allowlist percentile chart param to block SQL injection ([#2464](https://github.com/chmonitor/chmonitor/issues/2464)) ([#2482](https://github.com/chmonitor/chmonitor/issues/2482)) ([1ec2ed3](https://github.com/chmonitor/chmonitor/commit/1ec2ed335377ba424056ca2b97dd8828617084ed))
* **security:** apply demo-host guard to 10 unguarded hostId API routes ([#2552](https://github.com/chmonitor/chmonitor/issues/2552)) ([f11a968](https://github.com/chmonitor/chmonitor/commit/f11a96803c34798d61315e90aef48c7ee022b04b)), closes [#2488](https://github.com/chmonitor/chmonitor/issues/2488)
* **security:** block comment bypass of SQL dangerous-function guard ([#2484](https://github.com/chmonitor/chmonitor/issues/2484)) ([8c1cab0](https://github.com/chmonitor/chmonitor/commit/8c1cab00c5bae699d684806ee1358edf0d8fe24d)), closes [#2465](https://github.com/chmonitor/chmonitor/issues/2465)
* **security:** dedupe constantTimeEqual into one tested implementation ([#2522](https://github.com/chmonitor/chmonitor/issues/2522)) ([119d6bf](https://github.com/chmonitor/chmonitor/commit/119d6bf44c89c5b3b7751347e3067ea06de17ede))
* **seo:** og images + meta audit across landing, docs, blog ([#2480](https://github.com/chmonitor/chmonitor/issues/2480)) ([c635e7b](https://github.com/chmonitor/chmonitor/commit/c635e7b7c3af9f0988e35de775549ed2f6a05014))
* **telemetry:** bound and dedupe /v1/event inserts ([#2531](https://github.com/chmonitor/chmonitor/issues/2531)) ([530f8f3](https://github.com/chmonitor/chmonitor/commit/530f8f3d1b8fdcee7a63672852f700b6bf52b8a1))
* **telemetry:** combine double WHERE clause in /v1/summary install-places query ([#2486](https://github.com/chmonitor/chmonitor/issues/2486)) ([168d029](https://github.com/chmonitor/chmonitor/commit/168d029afd7892b88a8b931a19513be12b996dce)), closes [#2466](https://github.com/chmonitor/chmonitor/issues/2466)


### ⚡ Performance

* **agent:** parallelize mv-designer candidate-shape processing ([#2556](https://github.com/chmonitor/chmonitor/issues/2556)) ([e8448c6](https://github.com/chmonitor/chmonitor/commit/e8448c6caa936fe026fb9cc06faffb67a073e0c7))
* **api:** cap table query result rows and surface truncation badge ([#2546](https://github.com/chmonitor/chmonitor/issues/2546)) ([6abfe59](https://github.com/chmonitor/chmonitor/commit/6abfe59cf55b7878c1bd1f9c6d909ab35c621426))
* **bundle:** lazy-load react-markdown in table-client error branch ([#2543](https://github.com/chmonitor/chmonitor/issues/2543)) ([f4b91c4](https://github.com/chmonitor/chmonitor/commit/f4b91c44e82fcc137fc9f576c10b82a519cb39d9))
* **dashboard:** stabilize useMergedHosts, dedupe query-key serialization, parallelize topology ([#2548](https://github.com/chmonitor/chmonitor/issues/2548)) ([008e9c1](https://github.com/chmonitor/chmonitor/commit/008e9c124284fd4397f37e9689e757a6f662cced))
* **landing,blog:** single themed &lt;img&gt; per screenshot slot, no double download ([#2562](https://github.com/chmonitor/chmonitor/issues/2562)) ([e8a8d27](https://github.com/chmonitor/chmonitor/commit/e8a8d27812eecef4fede47498716b87ef7ff73ad))


### ♻️ Refactoring

* **landing:** fully static rendering without React islands ([#2425](https://github.com/chmonitor/chmonitor/issues/2425)) ([cfb6948](https://github.com/chmonitor/chmonitor/commit/cfb694821450e2b51b0a050f88a418d2499cda93))

## [0.2.13](https://github.com/chmonitor/chmonitor/compare/v0.2.12...v0.2.13) (2026-07-06)


### ✨ Features

* **advisor:** capacity forecast + TTL advisor tools, recommend-only (plan 50) ([#2222](https://github.com/chmonitor/chmonitor/issues/2222)) ([0af61a8](https://github.com/chmonitor/chmonitor/commit/0af61a8aec36b64e15cebaa99495ce2cd441e13a))
* **advisor:** MV/projection designer, recommend-only (plan 47) ([#2237](https://github.com/chmonitor/chmonitor/issues/2237)) ([db35d2d](https://github.com/chmonitor/chmonitor/commit/db35d2defc4116d9ce544a5944269a3a6d03c319))
* **advisor:** proactive weekly health report, styled HTML narrative (plan 52) ([#2253](https://github.com/chmonitor/chmonitor/issues/2253)) ([59487ab](https://github.com/chmonitor/chmonitor/commit/59487abd5262b719fb955d1ace33229ca4141bd5))
* **advisor:** query optimization advisor engine, recommend-only (plan 46) ([#2234](https://github.com/chmonitor/chmonitor/issues/2234)) ([b132509](https://github.com/chmonitor/chmonitor/commit/b132509cec3d762377d28266549270bf91312311))
* **advisor:** read-only EXPLAIN-based query cost estimator (plan 49) ([#2233](https://github.com/chmonitor/chmonitor/issues/2233)) ([a3acf68](https://github.com/chmonitor/chmonitor/commit/a3acf686c55dc17ff91cf70d963228443f0c1da9))
* **agent:** clickable follow-up suggestion chips ([#2324](https://github.com/chmonitor/chmonitor/issues/2324)) ([#2331](https://github.com/chmonitor/chmonitor/issues/2331)) ([8cff7a2](https://github.com/chmonitor/chmonitor/commit/8cff7a20136a161f3403e0e9c399ce64d667a64f))
* **agent:** find_reference_query — retrieve over the QueryConfig library ([#2325](https://github.com/chmonitor/chmonitor/issues/2325)) ([#2327](https://github.com/chmonitor/chmonitor/issues/2327)) ([0991794](https://github.com/chmonitor/chmonitor/commit/0991794a54ace3aed3f72a0151db3b97a24058cd))
* **agent:** list_slow_query_patterns tool + harden query-optimization loop ([#2306](https://github.com/chmonitor/chmonitor/issues/2306)) ([c15f6a7](https://github.com/chmonitor/chmonitor/commit/c15f6a7a8be235dcfe169613f3ecd1be4f56340c)), closes [#2263](https://github.com/chmonitor/chmonitor/issues/2263)
* **agents:** open MCP "Connect" entries in dialogs ([#2292](https://github.com/chmonitor/chmonitor/issues/2292)) ([845b2aa](https://github.com/chmonitor/chmonitor/commit/845b2aab05d5499277ee07a556d459aa76d39609))
* **agent:** tool-first operating rules + behavioral eval tracking ([#2321](https://github.com/chmonitor/chmonitor/issues/2321)) ([3f5cfaf](https://github.com/chmonitor/chmonitor/commit/3f5cfaf2babbbc09b095bc289bdfd8d2292243e4))
* **alerting:** alert ack / manual resolution (plan 29) ([#2258](https://github.com/chmonitor/chmonitor/issues/2258)) ([f5eda59](https://github.com/chmonitor/chmonitor/commit/f5eda599087dec91922ff5594c548fbe2296ee14))
* **alerting:** compound alert rules (plan 31) ([#2249](https://github.com/chmonitor/chmonitor/issues/2249)) ([24c782e](https://github.com/chmonitor/chmonitor/commit/24c782e44703ad204375b569f5058c431306e896))
* **alerting:** custom alert rule builder (plan 32) ([#2257](https://github.com/chmonitor/chmonitor/issues/2257)) ([8401a50](https://github.com/chmonitor/chmonitor/commit/8401a502d0e81e4babc241743b077219fbaf4d0d))
* **alerting:** email alert adapter — Mailgun/SendGrid (plan 25) ([#2218](https://github.com/chmonitor/chmonitor/issues/2218)) ([aaac26e](https://github.com/chmonitor/chmonitor/commit/aaac26efb01a6d54ad630d4eb058892e5a4b9229))
* **alerting:** maintenance windows / alert suppression (plan 28) ([#2254](https://github.com/chmonitor/chmonitor/issues/2254)) ([2340f98](https://github.com/chmonitor/chmonitor/commit/2340f98d6ab75b12ef7798e31925308de81cee05))
* **alerting:** Opsgenie adapter (plan 26) ([#2248](https://github.com/chmonitor/chmonitor/issues/2248)) ([42e793d](https://github.com/chmonitor/chmonitor/commit/42e793d674cd06a9f2bf97f03e343e4ad60df455))
* **alerting:** PagerDuty escalation / on-call routing (plan 34) ([#2281](https://github.com/chmonitor/chmonitor/issues/2281)) ([9f1a8b0](https://github.com/chmonitor/chmonitor/commit/9f1a8b0c6ea30f9b50b491cf946af3a5a9bb7546))
* **alerting:** per-rule/per-host alert routing (plan 30) ([#2269](https://github.com/chmonitor/chmonitor/issues/2269)) ([c103b7c](https://github.com/chmonitor/chmonitor/commit/c103b7c6392cb20b555595033903c28dca83e2b9))
* **alerting:** remediation action links (plan 33) ([#2255](https://github.com/chmonitor/chmonitor/issues/2255)) ([602be6c](https://github.com/chmonitor/chmonitor/commit/602be6cea18842c0d276e10e2328c13808719993))
* **analytics:** full-capture PostHog across dashboard, docs, landing, blog ([#2344](https://github.com/chmonitor/chmonitor/issues/2344)) ([4985ba7](https://github.com/chmonitor/chmonitor/commit/4985ba7d82166b7bf1991c30b6de3fad20acf515))
* **analytics:** privacy-respecting PostHog funnel instrumentation, off by default (plan 62) ([#2219](https://github.com/chmonitor/chmonitor/issues/2219)) ([cf9f84f](https://github.com/chmonitor/chmonitor/commit/cf9f84fcd421cf8ad4d6d45c2a916167cb46fc7d))
* **api:** Query Insights API — list + detail for slow query patterns ([#2310](https://github.com/chmonitor/chmonitor/issues/2310)) ([e8cf70b](https://github.com/chmonitor/chmonitor/commit/e8cf70b9498ab6ed8d5a98b5bd22c6906d186873))
* **audit:** org-scoped audit log + CSV export (plan 22) ([#2232](https://github.com/chmonitor/chmonitor/issues/2232)) ([1f6e3b6](https://github.com/chmonitor/chmonitor/commit/1f6e3b6c76a8000e5811e52d9c41e24286df2a33))
* **billing:** AI monthly-spend meter + honest deferred labels on usage card (plan 16) ([#2267](https://github.com/chmonitor/chmonitor/issues/2267)) ([7ebddc1](https://github.com/chmonitor/chmonitor/commit/7ebddc13e0a32253c74f185cbdbf2d05c7c12b46))
* **billing:** downgrade protection modal (plan 19) ([#2291](https://github.com/chmonitor/chmonitor/issues/2291)) ([82dabf9](https://github.com/chmonitor/chmonitor/commit/82dabf918ebee11f9681e5c61785215bbbaa94af))
* **billing:** meter AI overage only past included allowance; Free hard-caps ([#2213](https://github.com/chmonitor/chmonitor/issues/2213)) ([f8f91c4](https://github.com/chmonitor/chmonitor/commit/f8f91c404af2f9a5d1e007881bae8a1fe1dc7e1d))
* **billing:** per-host overage billing (plan 18) ([#2289](https://github.com/chmonitor/chmonitor/issues/2289)) ([1c77974](https://github.com/chmonitor/chmonitor/commit/1c77974355e0d9ddab87f857e4d1c3df34f657fd))
* **billing:** seat-cap invite-time gate (plan 20) ([#2290](https://github.com/chmonitor/chmonitor/issues/2290)) ([8524cc1](https://github.com/chmonitor/chmonitor/commit/8524cc143090c9d084173cff3d0cd767bb727a0f))
* **billing:** upgrade paywall modal (plan 15) ([#2273](https://github.com/chmonitor/chmonitor/issues/2273)) ([5d577ff](https://github.com/chmonitor/chmonitor/commit/5d577ff25db55243af2c00776c39a746dba639fd))
* **blog:** redirect /v0.3 to blog, add more v0.3 screenshots ([#2353](https://github.com/chmonitor/chmonitor/issues/2353)) ([57d2f9f](https://github.com/chmonitor/chmonitor/commit/57d2f9f28e3c9f1b643b03403941ef92b70361fc))
* **cache:** enable Cloudflare Workers Cache across workers ([#2412](https://github.com/chmonitor/chmonitor/issues/2412)) ([cff4579](https://github.com/chmonitor/chmonitor/commit/cff4579438758a00dee3b4453306ca5f17b89b8b))
* **ch-cloud:** ClickHouse Cloud connect preset + optional billing usage sync (plan 41) ([#2240](https://github.com/chmonitor/chmonitor/issues/2240)) ([63aa030](https://github.com/chmonitor/chmonitor/commit/63aa030fc3ab475b45776ed5d7014d463f1f1b13))
* **charts:** collapse to per-row mini preview instead of unmounting ([#2358](https://github.com/chmonitor/chmonitor/issues/2358)) ([5c88a16](https://github.com/chmonitor/chmonitor/commit/5c88a1664ac5d252c8c5f3a0353d6a78b2efc18e))
* **charts:** declarative chart schema + loader (plan 58) ([#2256](https://github.com/chmonitor/chmonitor/issues/2256)) ([7b88654](https://github.com/chmonitor/chmonitor/commit/7b8865404e24081ba092bbbd62c4db2c6f93471d))
* **dashboards:** AI-generated dashboards (plan 59) ([#2280](https://github.com/chmonitor/chmonitor/issues/2280)) ([116afbb](https://github.com/chmonitor/chmonitor/commit/116afbb37259f9cb6960e1f0986befac923c6150))
* **dashboards:** custom dashboard builder grid (plan 57) ([#2265](https://github.com/chmonitor/chmonitor/issues/2265)) ([c77267b](https://github.com/chmonitor/chmonitor/commit/c77267b45109abc495ca0706569061446165741d))
* **dashboards:** D1 persistence + read-only sharing, owner-scoped (plan 56) ([#2224](https://github.com/chmonitor/chmonitor/issues/2224)) ([553c62f](https://github.com/chmonitor/chmonitor/commit/553c62f456278fe356ae634ce7f401867a9997d6))
* **deployments:** GitHub deploy-correlation (plan 45) ([#2238](https://github.com/chmonitor/chmonitor/issues/2238)) ([37d1b31](https://github.com/chmonitor/chmonitor/commit/37d1b3120b9eb31171410c94d8e86f941eb194e7))
* **docs:** blog/content engine — calendar, templates, RSS, release sync, latest-posts widget (plan 67) ([#2250](https://github.com/chmonitor/chmonitor/issues/2250)) ([ddca937](https://github.com/chmonitor/chmonitor/commit/ddca937cc439c4c036605d0d78d6c56a8c94ed27))
* **events:** inbound event bus — /api/events/ingest, queue-or-inline (plan 36) ([#2236](https://github.com/chmonitor/chmonitor/issues/2236)) ([597aa0a](https://github.com/chmonitor/chmonitor/commit/597aa0a8ba36b63eec3d82dfe8b6810506945e30))
* **events:** outbound webhook subscription bus, HMAC + SSRF-guarded (plan 44) ([#2235](https://github.com/chmonitor/chmonitor/issues/2235)) ([6eaaccc](https://github.com/chmonitor/chmonitor/commit/6eaaccc9236488b08cd6170d442267585f910aba))
* **expensive-queries:** adjustable window+duration filters, faster scan, fix empty-state ([#2276](https://github.com/chmonitor/chmonitor/issues/2276)) ([179b6a8](https://github.com/chmonitor/chmonitor/commit/179b6a8d285c306e068c9021b8c2beb358df6e56))
* **explain:** redesign page, add query picker and query_id prefill ([#2285](https://github.com/chmonitor/chmonitor/issues/2285)) ([8a6bf15](https://github.com/chmonitor/chmonitor/commit/8a6bf15d7903ebec928a5076f677d5c6110b1592))
* **explorer:** copy-friendly names, DDL beautify toggle, compact Indexes tab ([#2294](https://github.com/chmonitor/chmonitor/issues/2294)) ([ad1c033](https://github.com/chmonitor/chmonitor/commit/ad1c0339ad884682feb4ea0c2999b69d749babc0))
* **health:** add mini trend sparkline to dense health check rows ([#2359](https://github.com/chmonitor/chmonitor/issues/2359)) ([fcc8ee8](https://github.com/chmonitor/chmonitor/commit/fcc8ee8d25feae701e4c830489fc034abb8541a5))
* **health:** persist dispatched alerts to D1 alert_events + history API ([#2231](https://github.com/chmonitor/chmonitor/issues/2231)) ([6b96cf0](https://github.com/chmonitor/chmonitor/commit/6b96cf042c4be43fb8e652a36a6496c386907245))
* **health:** redesign health cards + generic per-check drill-down to affected rows ([#2277](https://github.com/chmonitor/chmonitor/issues/2277)) ([98e944f](https://github.com/chmonitor/chmonitor/commit/98e944ff96fb000eef052db19bc71e743591602f))
* **health:** severity-tiered Health page redesign ([#2346](https://github.com/chmonitor/chmonitor/issues/2346)) ([aaebd43](https://github.com/chmonitor/chmonitor/commit/aaebd43b8e253b0fde6ebcbcb8b2766ff55a1907))
* **host:** edit/details dialog on host switcher, permission-gated ([#2371](https://github.com/chmonitor/chmonitor/issues/2371)) ([6b33724](https://github.com/chmonitor/chmonitor/commit/6b3372440f1666de26cf825ec64423db0666bac9))
* **insights:** add memory, read-throughput, top-users charts; widen zoom dialog ([#2350](https://github.com/chmonitor/chmonitor/issues/2350)) ([d7fa0ea](https://github.com/chmonitor/chmonitor/commit/d7fa0ea4b31ea9fe41f611cc78c1cbad94ff01a2))
* **insights:** add Query Insights overview page ([#2307](https://github.com/chmonitor/chmonitor/issues/2307)) ([0bc4585](https://github.com/chmonitor/chmonitor/commit/0bc4585f0ee58d1eed4eee5575a1e43b9d68bbe7))
* **insights:** AI Insights section + schema optimization suggestions ([#2343](https://github.com/chmonitor/chmonitor/issues/2343)) ([19e1c80](https://github.com/chmonitor/chmonitor/commit/19e1c803d6bf498ccaa85fe7b41c71150d182086))
* **insights:** normalized slow-query-patterns table (plan 2261) ([#2303](https://github.com/chmonitor/chmonitor/issues/2303)) ([8dba82e](https://github.com/chmonitor/chmonitor/commit/8dba82edb25806e3064eab5f18c14168dade4dff))
* **insights:** per-cluster statistical anomaly baselines with cold-start fallback (plan 48) ([#2217](https://github.com/chmonitor/chmonitor/issues/2217)) ([6bf332d](https://github.com/chmonitor/chmonitor/commit/6bf332d67292f0ac98175c70a68172b11ef527e9))
* **insights:** query pattern detail flyout + recent queries panel (plan 2262) ([#2316](https://github.com/chmonitor/chmonitor/issues/2316)) ([9b60111](https://github.com/chmonitor/chmonitor/commit/9b601113334226fc325f6118b280dbd160a79ec8))
* **insights:** redesign overview strip + insights board, add operational collectors ([#2296](https://github.com/chmonitor/chmonitor/issues/2296)) ([99c4a57](https://github.com/chmonitor/chmonitor/commit/99c4a57fdad91ff8a41e624e20bd8df2b76e3d84))
* **insights:** separate AI Insights from Statistics Insights on both pages ([#2356](https://github.com/chmonitor/chmonitor/issues/2356)) ([8457ee8](https://github.com/chmonitor/chmonitor/commit/8457ee81487f6d11f9850fd1a1b4a3971d7c9941))
* **insights:** static mock example (no LLM, guest-safe) + Statistics Insights threshold settings ([#2366](https://github.com/chmonitor/chmonitor/issues/2366)) ([5b04fa7](https://github.com/chmonitor/chmonitor/commit/5b04fa7668d0d2eea1e878e61ca14450ff85599b))
* **landing,blog:** per-page OG images + SEO meta/schema audit (plan 69) ([#2223](https://github.com/chmonitor/chmonitor/issues/2223)) ([d61847a](https://github.com/chmonitor/chmonitor/commit/d61847ac4e1a441c0a7f1ff3bef91ef46ec5b5ae))
* **landing:** add Slow Queries and PeerDB Mirrors to hero gallery ([#2354](https://github.com/chmonitor/chmonitor/issues/2354)) ([beedc95](https://github.com/chmonitor/chmonitor/commit/beedc955cd4d6a67eb88b5b2597090205cf7c95f))
* **landing:** editorial halftone hero + CTA, real screenshots, serif sections ([#2197](https://github.com/chmonitor/chmonitor/issues/2197)) ([e7ccd58](https://github.com/chmonitor/chmonitor/commit/e7ccd582ea720b33132e637e710f7e8cbb4659f5))
* **landing:** feature-sections advisor/alerts refresh (plan 61) ([#2251](https://github.com/chmonitor/chmonitor/issues/2251)) ([cdb027b](https://github.com/chmonitor/chmonitor/commit/cdb027bc6c94205b40da8dda27c2c2846a7d1768))
* **landing:** finish shadcn section rebuild + hero redesign + fixes ([#2396](https://github.com/chmonitor/chmonitor/issues/2396)) ([2c3983d](https://github.com/chmonitor/chmonitor/commit/2c3983de39b0255abe8a3357c1a8c9544f86af9e))
* **landing:** hero GitHub star badge + shared build-time star fetch (plan 68) ([#2228](https://github.com/chmonitor/chmonitor/issues/2228)) ([179d69f](https://github.com/chmonitor/chmonitor/commit/179d69fecf25d25b15002d19b6018f490523027d))
* **landing:** hero wedge refresh — advisor + real-time alerts (plan 60) ([#2241](https://github.com/chmonitor/chmonitor/issues/2241)) ([6312d2b](https://github.com/chmonitor/chmonitor/commit/6312d2bfbae2ac5174d820c0b30ba739861c070d))
* **landing:** honest /vs-* comparison pages (Grafana, Datadog, ClickHouse Cloud) ([#2247](https://github.com/chmonitor/chmonitor/issues/2247)) ([e1bf253](https://github.com/chmonitor/chmonitor/commit/e1bf253aebd2934b814907244392e713f5949894))
* **landing:** refresh screenshots, add Cluster Insights section, static hero ([#2329](https://github.com/chmonitor/chmonitor/issues/2329)) ([5f2e8a4](https://github.com/chmonitor/chmonitor/commit/5f2e8a4ef4e589c8d6ff684ced9ea565f222df06))
* **landing:** remove 'Open source, built in public' section from homepage ([#2341](https://github.com/chmonitor/chmonitor/issues/2341)) ([e3fe5f2](https://github.com/chmonitor/chmonitor/commit/e3fe5f22431f6e37e5ea0e7fd65884df9bb368ad))
* **landing:** SEO use-case landing pages (plan 64) ([#2239](https://github.com/chmonitor/chmonitor/issues/2239)) ([1ae59d7](https://github.com/chmonitor/chmonitor/commit/1ae59d7217e7c19eceea0576a067251c567578f1))
* **landing:** shadcn hero + blue theme + v0.3 screenshots ([#2394](https://github.com/chmonitor/chmonitor/issues/2394)) ([9556197](https://github.com/chmonitor/chmonitor/commit/95561976ffc8d8b591942eeded2a3a6e80621143))
* **mcp:** per-user external MCP server registry (register, validate, load) (plan 43) ([#2271](https://github.com/chmonitor/chmonitor/issues/2271)) ([92fb45f](https://github.com/chmonitor/chmonitor/commit/92fb45fecfd2191c08dd3141743ff53878cbc259))
* **menu:** nest Insights and Insights Settings under an Insights parent ([#2342](https://github.com/chmonitor/chmonitor/issues/2342)) ([3e4424f](https://github.com/chmonitor/chmonitor/commit/3e4424fff89b2267496d7758b4cec84f295aa5be))
* **metrics:** cached feature-gated Prometheus /metrics exporter (plan 35) ([#2215](https://github.com/chmonitor/chmonitor/issues/2215)) ([649c4ab](https://github.com/chmonitor/chmonitor/commit/649c4ab35acd621d8f50b1d352d6ad035cd3a553))
* **onboarding:** 'Try with sample ClickHouse' preset + convert CTA (plan 66) ([#2225](https://github.com/chmonitor/chmonitor/issues/2225)) ([aae050c](https://github.com/chmonitor/chmonitor/commit/aae050cfa8b9b6daf6e8c7aa29871c3817eb5c58))
* **otel:** opt-in OTel trace export, off by default (plan 39) ([#2243](https://github.com/chmonitor/chmonitor/issues/2243)) ([ad67d2e](https://github.com/chmonitor/chmonitor/commit/ad67d2e830bbae2c5ddf50e642b00e46445a6c67))
* **platform:** add lib/target module for platform detection (PR1 of [#2187](https://github.com/chmonitor/chmonitor/issues/2187)) ([#2304](https://github.com/chmonitor/chmonitor/issues/2304)) ([5627d03](https://github.com/chmonitor/chmonitor/commit/5627d03a22d2430224a6e6a820521a5a528bc084))
* **queries-insights:** moving-average band + threshold anomaly overlays on charts ([#2367](https://github.com/chmonitor/chmonitor/issues/2367)) ([966da9c](https://github.com/chmonitor/chmonitor/commit/966da9c16931f835252868bfaf7f4bb8774923c1))
* **query-cache:** redesign page with row expansion, hit-rate chart, cleaner columns ([#2283](https://github.com/chmonitor/chmonitor/issues/2283)) ([ba80f5c](https://github.com/chmonitor/chmonitor/commit/ba80f5c0e3c7f127b1e94d977b73987a8b17bd27))
* **query-config:** community query-pack registry ([#2230](https://github.com/chmonitor/chmonitor/issues/2230)) ([0f89e21](https://github.com/chmonitor/chmonitor/commit/0f89e2170fc89c7cb6779001e9083d43a3888b78))
* **query-config:** self-hosted local config override (queries.d) ([#2221](https://github.com/chmonitor/chmonitor/issues/2221)) ([63006c4](https://github.com/chmonitor/chmonitor/commit/63006c4f928c61204d8d5fbdb5b3c889437bd84a))
* **query-metric-log:** expandable SQL rows, formatted metrics, sampled-memory chart ([#2287](https://github.com/chmonitor/chmonitor/issues/2287)) ([c18c7f0](https://github.com/chmonitor/chmonitor/commit/c18c7f0e5a152eaa27b4ef5871b8d35ec2cd053d))
* **query:** child-query lineage + heuristic insights on detail page ([#2393](https://github.com/chmonitor/chmonitor/issues/2393)) ([21e4aaf](https://github.com/chmonitor/chmonitor/commit/21e4aaf4a74406afe634b3cbe002b42ab1307c0e))
* **query:** enrich query-detail data (stack trace, upstream tables, lineage) ([#2377](https://github.com/chmonitor/chmonitor/issues/2377)) ([983dac2](https://github.com/chmonitor/chmonitor/commit/983dac2406bda3610bf8f90f6fe7e475f81d67bb))
* **query:** query-stages chart (per-processor duration breakdown) ([#2395](https://github.com/chmonitor/chmonitor/issues/2395)) ([e850723](https://github.com/chmonitor/chmonitor/commit/e8507236ccbab514feb30e124f32d49bf854708f))
* **query:** SQL panel with syntax highlight + beautify toggle ([#2376](https://github.com/chmonitor/chmonitor/issues/2376)) ([0c170ef](https://github.com/chmonitor/chmonitor/commit/0c170efb240ebd7858369d55827b5b9fc4cbcd3a))
* **recent-queries:** expandable rows + readable column headers ([#2345](https://github.com/chmonitor/chmonitor/issues/2345)) ([c4c9eee](https://github.com/chmonitor/chmonitor/commit/c4c9eeeb0ae57c8e0af87eda96d27413ef7eb9e5))
* **running-queries:** keep expanded queries as Done on finish + Explain link ([#2279](https://github.com/chmonitor/chmonitor/issues/2279)) ([151639b](https://github.com/chmonitor/chmonitor/commit/151639bc4e80764151997ac01e0a248a5f86a5e3))
* **slack:** native Slack app with OAuth, slash commands, Home tab, ACK buttons (plan 37) ([#2275](https://github.com/chmonitor/chmonitor/issues/2275)) ([88e4c7c](https://github.com/chmonitor/chmonitor/commit/88e4c7c23fd0ab04cbdef4d6fb8777b6f4ca8e14))
* **ui:** blur dialog background, document anti-slop design rule ([#2357](https://github.com/chmonitor/chmonitor/issues/2357)) ([e622df2](https://github.com/chmonitor/chmonitor/commit/e622df20f3920b056b5369cff2bf5a744c39709a))
* **ui:** migrate shadcn components from Radix UI to Base UI ([#2361](https://github.com/chmonitor/chmonitor/issues/2361)) ([9da2d43](https://github.com/chmonitor/chmonitor/commit/9da2d430ed344736273869db017692b8fd8f34e4))
* **user-processes:** enrich page with live + windowed per-user query_log activity ([#2288](https://github.com/chmonitor/chmonitor/issues/2288)) ([35a7636](https://github.com/chmonitor/chmonitor/commit/35a7636a5cc76603d22ced1e1d0235b51263217d))


### 🐛 Bug Fixes

* **about:** correct license from MIT to GPL-3.0 ([#2372](https://github.com/chmonitor/chmonitor/issues/2372)) ([48355bd](https://github.com/chmonitor/chmonitor/commit/48355bd66ebbec3eb8baf59f9990f544b760a88f))
* **agent-chat:** clean agent starting state ([#2295](https://github.com/chmonitor/chmonitor/issues/2295)) ([17e6f35](https://github.com/chmonitor/chmonitor/commit/17e6f35b92c2bfc6ce1a4b0505086f905ce73b2b))
* **agent:** expose 7 hidden tools in system prompt + anti-drift guard ([#2320](https://github.com/chmonitor/chmonitor/issues/2320)) ([77ad992](https://github.com/chmonitor/chmonitor/commit/77ad992335bc6c7aebd3ea0dc4d6b48dd771afa8))
* **agent:** fix settings page auth error, merge tabs, redesign MCP tab, fix menu highlight ([#2349](https://github.com/chmonitor/chmonitor/issues/2349)) ([1c49c2a](https://github.com/chmonitor/chmonitor/commit/1c49c2a28144c6f0744c2f9f9ac22144d1fb06eb))
* **agent:** polish tool-call chat rendering — stable streaming + collapsible rows ([#2274](https://github.com/chmonitor/chmonitor/issues/2274)) ([8d0e6b1](https://github.com/chmonitor/chmonitor/commit/8d0e6b11acc71790326ece5baa0e009125717862))
* **alerting:** commit dedup state only after webhook delivery to stop dropped alerts ([#2205](https://github.com/chmonitor/chmonitor/issues/2205)) ([cc43786](https://github.com/chmonitor/chmonitor/commit/cc437860b4c169b2a57b4fac60ad38b821ad49b4))
* **api:** enable ClickHouse query cache on read-only polling paths ([#2313](https://github.com/chmonitor/chmonitor/issues/2313)) ([6091f97](https://github.com/chmonitor/chmonitor/commit/6091f9713e3bcd00fe59bd2eafee80fbf5167031))
* **api:** floor fractional range hours before binding to UInt32 ([#2312](https://github.com/chmonitor/chmonitor/issues/2312)) ([fbf9881](https://github.com/chmonitor/chmonitor/commit/fbf9881c4aa26472815614b4bcdb809cf6852592))
* **billing,organization:** hide cloud-only routes on OSS, fix org card ([#2374](https://github.com/chmonitor/chmonitor/issues/2374)) ([ca975db](https://github.com/chmonitor/chmonitor/commit/ca975db0700cc9ac6733d8ae35d9eb92db108e76))
* **cf:** /healthz 500 from Sentry locking the response body ([#2352](https://github.com/chmonitor/chmonitor/issues/2352)) ([a6c6521](https://github.com/chmonitor/chmonitor/commit/a6c6521e80abe28783f02d663f15369e97dd8c23))
* **charts:** replace dev-facing empty state with a user-friendly one ([#2375](https://github.com/chmonitor/chmonitor/issues/2375)) ([4c988fc](https://github.com/chmonitor/chmonitor/commit/4c988fc54329cb64fab083627242ce1c03c09387))
* **ci:** bump remaining bun pins to 1.3.14 (fixes deploy/landing ENOENT) ([#2252](https://github.com/chmonitor/chmonitor/issues/2252)) ([075b38f](https://github.com/chmonitor/chmonitor/commit/075b38f2b97f342fdb80e6700a8d16025152e06b))
* **ci:** bump unit-tests bun-version to 1.3.14 to fix coverage WriteFailed ([#2242](https://github.com/chmonitor/chmonitor/issues/2242)) ([cc3b790](https://github.com/chmonitor/chmonitor/commit/cc3b790c31bb63afa1608d567534b36fef4d14b3))
* **ci:** drop text coverage reporter to avoid Bun WriteFailed crash ([#2301](https://github.com/chmonitor/chmonitor/issues/2301)) ([d3d9606](https://github.com/chmonitor/chmonitor/commit/d3d96066a1feefff196b53dd8556d6ce72255c4a)), closes [#2299](https://github.com/chmonitor/chmonitor/issues/2299)
* **ci:** pin dtolnay/rust-toolchain to [@stable](https://github.com/stable), not a numeric tag ([#2198](https://github.com/chmonitor/chmonitor/issues/2198)) ([3bceeb4](https://github.com/chmonitor/chmonitor/commit/3bceeb4024c5e616a15a492ac3a08af03bdd31a2))
* **cloud:** extend demo-host guard to remaining hostId data routes ([#2315](https://github.com/chmonitor/chmonitor/issues/2315)) ([2abc14b](https://github.com/chmonitor/chmonitor/commit/2abc14b224d34327ca6917b93800eb1e0e1c4f45))
* **cloud:** reject non-negative hostId for authenticated cloud principals ([#2302](https://github.com/chmonitor/chmonitor/issues/2302)) ([831c935](https://github.com/chmonitor/chmonitor/commit/831c935bed9a6d7509bd512ea8fb5c8451e3f928))
* **conversations:** scope upsert to owner to close cross-tenant IDOR ([#2203](https://github.com/chmonitor/chmonitor/issues/2203)) ([71a8ee2](https://github.com/chmonitor/chmonitor/commit/71a8ee21dd71edb3997278f44921fa46403ed37a))
* **db:** resolve alert_acks migration collision ([#2300](https://github.com/chmonitor/chmonitor/issues/2300)) ([0dc7dc2](https://github.com/chmonitor/chmonitor/commit/0dc7dc2e477cee073585e2d1a362140cc1ed3e7b))
* **docs,landing,blog:** move Slack/Discord alerting guide to docs, fix broken links ([#2334](https://github.com/chmonitor/chmonitor/issues/2334)) ([57ae77a](https://github.com/chmonitor/chmonitor/commit/57ae77a3b6a6fbca56bc1e0a9acc25dc010ef573))
* **findings:** avoid event_time alias shadowing in findings query ([#2173](https://github.com/chmonitor/chmonitor/issues/2173)) ([#2200](https://github.com/chmonitor/chmonitor/issues/2200)) ([a61c9c5](https://github.com/chmonitor/chmonitor/commit/a61c9c5b59c758d5c56bf0842abe0f13698985b3))
* **health:** remove redundant card border rail, fix detail dialog overflow ([#2355](https://github.com/chmonitor/chmonitor/issues/2355)) ([42b4113](https://github.com/chmonitor/chmonitor/commit/42b4113c2be7c0a99375e16749373c13ac7943ae))
* **history-queries:** enable row expand + share running-queries design ([#2297](https://github.com/chmonitor/chmonitor/issues/2297)) ([dc1eb9c](https://github.com/chmonitor/chmonitor/commit/dc1eb9c82d915ca034b93cb9c6fd213da4096604))
* **hooks:** correct keyboard-shortcut modifiers, debounce ref/identity, csv CR quoting ([#2157](https://github.com/chmonitor/chmonitor/issues/2157)) ([0b88cb2](https://github.com/chmonitor/chmonitor/commit/0b88cb2827c32e6f412d1f7b43d47b5832c59655))
* **insights:** break baseline import cycle + clear round-3 format drift ([#2220](https://github.com/chmonitor/chmonitor/issues/2220)) ([078024c](https://github.com/chmonitor/chmonitor/commit/078024cd03ba427f29b7445f03058d07f2c45c93))
* **insights:** break weekly-report/weekly-report-html circular import ([#2270](https://github.com/chmonitor/chmonitor/issues/2270)) ([d124f75](https://github.com/chmonitor/chmonitor/commit/d124f75f1d4b0e3f43fb54b609394b6f56e9f6e8))
* **insights:** rank notable runs server-side, not from a capped sample ([#2317](https://github.com/chmonitor/chmonitor/issues/2317)) ([3ae79ac](https://github.com/chmonitor/chmonitor/commit/3ae79ac07a8a8c0615dbcaa443ccc2d961265698))
* **menu:** hide Billing & Organization in OSS; cleaner insight card border ([#2397](https://github.com/chmonitor/chmonitor/issues/2397)) ([6c82440](https://github.com/chmonitor/chmonitor/commit/6c824409ec447188eed0a05f660e1eb89d2fadbf))
* **menu:** remove docs link from Operations parent menu item ([#2373](https://github.com/chmonitor/chmonitor/issues/2373)) ([fa72f67](https://github.com/chmonitor/chmonitor/commit/fa72f673b6c5d68c4a2cf7771bb71a149d5f3ac4))
* **peerdb:** stop infinite render loop on peer topology graph (React [#185](https://github.com/chmonitor/chmonitor/issues/185)) ([#2293](https://github.com/chmonitor/chmonitor/issues/2293)) ([d2effb2](https://github.com/chmonitor/chmonitor/commit/d2effb2f4c5ccced7f982b396fbc7ce70c84eb58))
* **query-config:** fail closed on malformed declarative config; document CHM_CONFIG_SOURCE ([#2214](https://github.com/chmonitor/chmonitor/issues/2214)) ([0963db3](https://github.com/chmonitor/chmonitor/commit/0963db355cdd9483e40f5557f3450914a8ec5fd9))
* **query-config:** keep query-metric-log flip-safe with a TS-only expandable allowlist ([#2298](https://github.com/chmonitor/chmonitor/issues/2298)) ([acde35e](https://github.com/chmonitor/chmonitor/commit/acde35e3faefd4089f4dde78cc3a6f6eb4952236))
* **security:** add readonly to browser-connection proxy + report-only CSP ([#2152](https://github.com/chmonitor/chmonitor/issues/2152)) ([1f155dd](https://github.com/chmonitor/chmonitor/commit/1f155dda080e4faba9d290da2b73e6caa25ed102))
* **security:** escape literals and validate privilege/target in management DDL ([#2208](https://github.com/chmonitor/chmonitor/issues/2208)) ([352b1d8](https://github.com/chmonitor/chmonitor/commit/352b1d8e8ae93220f830fc286b0772bba285b791))
* **security:** require write-auth on health/webhook SSRF proxy ([#2204](https://github.com/chmonitor/chmonitor/issues/2204)) ([734f62b](https://github.com/chmonitor/chmonitor/commit/734f62bee13947a8b2e691dfe72c71d161c61526))
* **test:** stop feature-permissions mock.module leak breaking main unit-tests ([#2314](https://github.com/chmonitor/chmonitor/issues/2314)) ([c6d1b02](https://github.com/chmonitor/chmonitor/commit/c6d1b029529a85b64bffde2c18aa98ef878cf80a))
* **theme:** brighten dark-mode --primary for readable filter pills ([#2340](https://github.com/chmonitor/chmonitor/issues/2340)) ([e08ad3c](https://github.com/chmonitor/chmonitor/commit/e08ad3cdc1692885e9f84c6e82b2159c26a100dd))
* **ui:** de-slop Example card icon and Health summary banner ([#2370](https://github.com/chmonitor/chmonitor/issues/2370)) ([9e9d084](https://github.com/chmonitor/chmonitor/commit/9e9d084a73f1e4a2e4576f674943ab38645d8696))
* **ui:** fix remaining Base UI CSS-var and data-attr mismatches from [#2361](https://github.com/chmonitor/chmonitor/issues/2361) ([#2364](https://github.com/chmonitor/chmonitor/issues/2364)) ([a4d3bac](https://github.com/chmonitor/chmonitor/commit/a4d3bacc850aef69e2cfa1d956a0f65d311e762f))
* **ui:** neutral chart skeleton on dark, wider failed-query dialogs ([#2365](https://github.com/chmonitor/chmonitor/issues/2365)) ([fb0e9c6](https://github.com/chmonitor/chmonitor/commit/fb0e9c6234ea359ce1609707b4d851db1d90ebb0))
* **ui:** restore Base UI orientation variants broken in Radix→Base UI migration ([#2363](https://github.com/chmonitor/chmonitor/issues/2363)) ([99a4a43](https://github.com/chmonitor/chmonitor/commit/99a4a436399a7464ff41054b543f19525beaaaa8))
* **ui:** wrap menu labels in groups to stop Base UI GroupContext crash ([#2369](https://github.com/chmonitor/chmonitor/issues/2369)) ([4f41b7d](https://github.com/chmonitor/chmonitor/commit/4f41b7dbc7bea1d8c20c542ddee62bad9a9af980))


### ⚡ Performance

* **api:** edge-cache anonymous public-read chart responses ([#2181](https://github.com/chmonitor/chmonitor/issues/2181)) ([#2311](https://github.com/chmonitor/chmonitor/issues/2311)) ([495c7ed](https://github.com/chmonitor/chmonitor/commit/495c7ed5b08ae678c0c3d6f59b6842adfabf1297))
* **api:** KV-back the /api/v1/data dashboard-query allowlist cache ([#2309](https://github.com/chmonitor/chmonitor/issues/2309)) ([a85ddb5](https://github.com/chmonitor/chmonitor/commit/a85ddb5523b8d808a51411d8857a85c1c72d4278)), closes [#2185](https://github.com/chmonitor/chmonitor/issues/2185)
* **auth:** skip Clerk verify on the anonymous public-read fast path ([#2308](https://github.com/chmonitor/chmonitor/issues/2308)) ([c9e7a23](https://github.com/chmonitor/chmonitor/commit/c9e7a2337b8cf718f4eff98bad2ca318293b8baf)), closes [#2186](https://github.com/chmonitor/chmonitor/issues/2186)
* **clickhouse:** KV-backed L2 cache for version + table-existence checks ([#2318](https://github.com/chmonitor/chmonitor/issues/2318)) ([0ccd2a1](https://github.com/chmonitor/chmonitor/commit/0ccd2a1803cefc01472bba03fd65c0efefda3199))
* **connections:** run multi-query charts in parallel on user connections ([#2206](https://github.com/chmonitor/chmonitor/issues/2206)) ([a351340](https://github.com/chmonitor/chmonitor/commit/a3513407aa308226681b7cd1706804f51f5c90bf))
* **data-table:** build body render key from primitives instead of JSON.stringify ([#2209](https://github.com/chmonitor/chmonitor/issues/2209)) ([b0768dc](https://github.com/chmonitor/chmonitor/commit/b0768dcc9619a6d3351613c20308ec0e10e6faf4))
* **failed-queries:** PREWHERE + drop unused columns; fix loading-vs-empty state ([#2278](https://github.com/chmonitor/chmonitor/issues/2278)) ([182e6a0](https://github.com/chmonitor/chmonitor/commit/182e6a0655f7ca571b128bf576541fd6b3709490))
* **history-queries:** default 24h window, lift window fns out of LIMIT, keep filter bar on empty ([#2347](https://github.com/chmonitor/chmonitor/issues/2347)) ([8952df9](https://github.com/chmonitor/chmonitor/commit/8952df91920ad80150e3a8ad5dad6431e76ef7d8))
* **insights:** throttle regeneration with server-side min-interval ([#2192](https://github.com/chmonitor/chmonitor/issues/2192)) ([c5b2ae4](https://github.com/chmonitor/chmonitor/commit/c5b2ae41c141bb0a15e61bb6fa5544b211db5cd7))
* **landing:** defer hero shader, lazy-load gallery, trim dead CSS, add Lighthouse CI check ([#2226](https://github.com/chmonitor/chmonitor/issues/2226)) ([267fe13](https://github.com/chmonitor/chmonitor/commit/267fe130df9a5fc08f9f135f8ce65c2806f5d419))
* **query:** drop volatile host-list dim from server-host query keys ([#2184](https://github.com/chmonitor/chmonitor/issues/2184)) ([#2201](https://github.com/chmonitor/chmonitor/issues/2201)) ([beb53c8](https://github.com/chmonitor/chmonitor/commit/beb53c8001f690d4b9eca7fe34e08d1f0c8ddc65))
* **query:** keep cached data on page revisits via 30s staleTime + keepPreviousData ([#2282](https://github.com/chmonitor/chmonitor/issues/2282)) ([d4a6641](https://github.com/chmonitor/chmonitor/commit/d4a6641f82d2eb01cc4ac59d29d8e9fa91875b19))
* **tables-overview:** cut per-part work in tables-overview query and nav badge ([#2284](https://github.com/chmonitor/chmonitor/issues/2284)) ([a11f543](https://github.com/chmonitor/chmonitor/commit/a11f543368cc6ca32facdc50388401a385077c61))


### ♻️ Refactoring

* **agent:** merge AI Agent/MCP Servers/MCP Server nav into one menu, add Agent Settings page ([#2336](https://github.com/chmonitor/chmonitor/issues/2336)) ([6934eca](https://github.com/chmonitor/chmonitor/commit/6934ecad0be8e9cb10cfc5831dbf3bf88f034ec0))
* **agent:** modularize the system prompt into named sections ([#2323](https://github.com/chmonitor/chmonitor/issues/2323)) ([#2330](https://github.com/chmonitor/chmonitor/issues/2330)) ([08aea1b](https://github.com/chmonitor/chmonitor/commit/08aea1bb037e6acf0dc28f59101c9d84daf4881b))
* **agent:** slim the inline ClickHouse encyclopedia into the skills ([#2323](https://github.com/chmonitor/chmonitor/issues/2323)) ([#2332](https://github.com/chmonitor/chmonitor/issues/2332)) ([4d4bc17](https://github.com/chmonitor/chmonitor/commit/4d4bc176af49d7fefd295662d501d22daa1ce7ca))
* **dashboard:** move Inbound Events into the Others menu section ([#2339](https://github.com/chmonitor/chmonitor/issues/2339)) ([e117bd9](https://github.com/chmonitor/chmonitor/commit/e117bd91264cd7a26db03d53f6315e36287f79ac))
* **mcp-server:** extract shared runReadonlyQuery helper for tools ([#2164](https://github.com/chmonitor/chmonitor/issues/2164)) ([3729229](https://github.com/chmonitor/chmonitor/commit/372922988f80416d71418adc37d2e5a522042c4a)), closes [#2148](https://github.com/chmonitor/chmonitor/issues/2148)
* **slow-queries:** premium table redesign, drop red row stripe, fix duration sizing ([#2272](https://github.com/chmonitor/chmonitor/issues/2272)) ([80805c0](https://github.com/chmonitor/chmonitor/commit/80805c08eefd8db2156967ddf72a722576f8bb77))
* **types:** replace any with generics in data-table and chart tooltip ([#2163](https://github.com/chmonitor/chmonitor/issues/2163)) ([331b354](https://github.com/chmonitor/chmonitor/commit/331b354602f5e609515321622657176bd1f5f95b))

## [0.2.12](https://github.com/chmonitor/chmonitor/compare/v0.2.11...v0.2.12) (2026-07-02)


### ✨ Features

* **agent:** Base UI chat thread + custom MCP server runtime ([#2003](https://github.com/chmonitor/chmonitor/issues/2003)) ([756607a](https://github.com/chmonitor/chmonitor/commit/756607a582b73946c71a3dcda8937a0bfb6c859e))
* **agent:** conversation-level session stats aggregate in thread ([#2102](https://github.com/chmonitor/chmonitor/issues/2102)) ([92abe84](https://github.com/chmonitor/chmonitor/commit/92abe8410111d3238307bb41261fe1fa18b643b5)), closes [#2074](https://github.com/chmonitor/chmonitor/issues/2074)
* **agent:** daily AI-quota indicator in chat UI ([#2103](https://github.com/chmonitor/chmonitor/issues/2103)) ([63ccd89](https://github.com/chmonitor/chmonitor/commit/63ccd898e862b964aae50a6cd0ef0d1016ee5bd5)), closes [#2073](https://github.com/chmonitor/chmonitor/issues/2073)
* **alerting:** pluggable rule engine + repl-lag/slow-query/MV-refresh rules ([#1970](https://github.com/chmonitor/chmonitor/issues/1970)) ([eeba8e0](https://github.com/chmonitor/chmonitor/commit/eeba8e0b88a08c3b8a191208f7eb81cb13dba3a4))
* **billing,config:** plan-benefits parity registry, private-host opt-in, blog polish ([#2038](https://github.com/chmonitor/chmonitor/issues/2038)) ([fcb8c11](https://github.com/chmonitor/chmonitor/commit/fcb8c11dd4bb91d0b49d0d3aafe40e96475a8d06))
* **billing:** centralize plan limit checks, enrich tiers, add pricing page ([#2029](https://github.com/chmonitor/chmonitor/issues/2029)) ([38d67cc](https://github.com/chmonitor/chmonitor/commit/38d67ccc18495581fdd41a5b61fc3972ef2326c6))
* **billing:** clearer AI label, yearly summary, inherited-row highlight, signed-out state ([#2037](https://github.com/chmonitor/chmonitor/issues/2037)) ([0be34e6](https://github.com/chmonitor/chmonitor/commit/0be34e60a20841a678cd1dc0c968ff09c8be22b9))
* **billing:** enforce monthly AI USD budget and fix daily-usage accounting ([#2104](https://github.com/chmonitor/chmonitor/issues/2104)) ([99c84f6](https://github.com/chmonitor/chmonitor/commit/99c84f6870d85ede310016ab1dd922407c30902b)), closes [#2071](https://github.com/chmonitor/chmonitor/issues/2071)
* **billing:** enforce per-tier plan limits (AI cap, seats, retention, MCP capability) ([#2039](https://github.com/chmonitor/chmonitor/issues/2039)) ([fe81ae2](https://github.com/chmonitor/chmonitor/commit/fe81ae2756492f8e919e3ca2039f3af8b9ec13e4))
* **billing:** org-scoped billing (lazy org on paid) + org UI ([#2019](https://github.com/chmonitor/chmonitor/issues/2019)) ([b6ad5d2](https://github.com/chmonitor/chmonitor/commit/b6ad5d2735f452ca93a0dc06479d30de9a03b64b))
* **billing:** Polar subscriptions + host-limit enforcement (cloud) ([#2018](https://github.com/chmonitor/chmonitor/issues/2018)) ([d83fde1](https://github.com/chmonitor/chmonitor/commit/d83fde1e96b72154a70c5f371bd34559757d618d))
* **billing:** pool host limit across org members ([#2035](https://github.com/chmonitor/chmonitor/issues/2035)) ([1a63aa6](https://github.com/chmonitor/chmonitor/commit/1a63aa64bfce229c526746a29c24003dadb35e0a))
* **billing:** production Polar config + e2e harness for billing/org flow ([#2020](https://github.com/chmonitor/chmonitor/issues/2020)) ([a066b40](https://github.com/chmonitor/chmonitor/commit/a066b40ce84d7fd1b4ef25b6e4e1ff0a8d807bab))
* **billing:** shared PlanCard across /billing + /setup — bigger, fancier, aligned CTAs ([#2021](https://github.com/chmonitor/chmonitor/issues/2021)) ([35bcf73](https://github.com/chmonitor/chmonitor/commit/35bcf73a578b2a3d178fb8fa4c219e38c3de1743))
* **billing:** theme Clerk components to shadcn design tokens ([#2034](https://github.com/chmonitor/chmonitor/issues/2034)) ([8e096fd](https://github.com/chmonitor/chmonitor/commit/8e096fdd8df0750b37e2215ccd4378ef97a3cffb))
* **billing:** usage read API + current-plan usage summary ([#2101](https://github.com/chmonitor/chmonitor/issues/2101)) ([1dada3f](https://github.com/chmonitor/chmonitor/commit/1dada3f643c01ac0847ecb3779c36fc683f2058f)), closes [#2072](https://github.com/chmonitor/chmonitor/issues/2072)
* **blog:** add blog.chmonitor.dev with v0.3 release post ([#2027](https://github.com/chmonitor/chmonitor/issues/2027)) ([9b92009](https://github.com/chmonitor/chmonitor/commit/9b9200929bcd273409bac4ecac4b333fa2632f90))
* **bug-handler:** email→GitHub-issue Cloudflare worker ([#2041](https://github.com/chmonitor/chmonitor/issues/2041)) ([0034bfd](https://github.com/chmonitor/chmonitor/commit/0034bfd912e5197366c7e4376362c471855c88f1))
* **cloud:** pop nav plan badge + add /sign-in,/sign-up routes ([#2026](https://github.com/chmonitor/chmonitor/issues/2026)) ([8c02405](https://github.com/chmonitor/chmonitor/commit/8c02405830ee3c944f1c1acd15e60b4d17067a61))
* **connections:** docs help in Add-host dialog + permission/connectivity guides ([#2045](https://github.com/chmonitor/chmonitor/issues/2045)) ([bf17e95](https://github.com/chmonitor/chmonitor/commit/bf17e95c1fd8a6a0ca1de502b2f47047718cec69))
* **connections:** two-column Add ClickHouse host dialog with help panel ([#2169](https://github.com/chmonitor/chmonitor/issues/2169)) ([d6fa9ee](https://github.com/chmonitor/chmonitor/commit/d6fa9eebbd55932869cd97fb7f7934bc8f66ddc2))
* **dashboard:** signed-out plans link + Add Host CTA for empty host state ([#2024](https://github.com/chmonitor/chmonitor/issues/2024)) ([8fce49c](https://github.com/chmonitor/chmonitor/commit/8fce49c5728954ec5b35d9d974128bd1cb9c6c19))
* **docs:** add chmonitor logo mark to docs nav ([#1978](https://github.com/chmonitor/chmonitor/issues/1978)) ([80134d2](https://github.com/chmonitor/chmonitor/commit/80134d2f9bc0a107c59679ae638670f6513e24b7))
* **docs:** add Mermaid, Twoslash, and llms.txt integrations ([#1981](https://github.com/chmonitor/chmonitor/issues/1981)) ([c98e62f](https://github.com/chmonitor/chmonitor/commit/c98e62f104adb5c1c926dc5b64cf4340d522c61a))
* **docs:** build-time Takumi OG image generation ([#1979](https://github.com/chmonitor/chmonitor/issues/1979)) ([a81455e](https://github.com/chmonitor/chmonitor/commit/a81455ee9070687cd40c5733f73b4f9e2683daa7))
* **docs:** migrate docs site from Astro Starlight to Fumadocs (TanStack Start) ([#1977](https://github.com/chmonitor/chmonitor/issues/1977)) ([cc6dd93](https://github.com/chmonitor/chmonitor/commit/cc6dd9303814c809b8b5b27970c18e10f3d3e339))
* **docs:** overhaul Fumadocs site — hero, theme, mermaid, nav tree, no dead links ([#1982](https://github.com/chmonitor/chmonitor/issues/1982)) ([2516f3d](https://github.com/chmonitor/chmonitor/commit/2516f3dc26d74ce0621bad784006653ae88693f6))
* **docs:** reorganize content tree and add cards, callouts, steps, tabs ([#1980](https://github.com/chmonitor/chmonitor/issues/1980)) ([abdb9e3](https://github.com/chmonitor/chmonitor/commit/abdb9e3c616ae394422f336c8c10c1e9ed480ae7))
* **docs:** reorganize into 3 tabs with nested sidebar ([#1985](https://github.com/chmonitor/chmonitor/issues/1985)) ([eda2032](https://github.com/chmonitor/chmonitor/commit/eda2032003aa6000a442ff9aff227b2b5b2329d5))
* **docs:** sidebar layout tabs as a dropdown ([#1984](https://github.com/chmonitor/chmonitor/issues/1984)) ([8dc8d41](https://github.com/chmonitor/chmonitor/commit/8dc8d41d5c715077d30eb6b3313cece1a20a585e))
* **docs:** stacked version + section dropdowns in sidebar ([#2000](https://github.com/chmonitor/chmonitor/issues/2000)) ([25ee382](https://github.com/chmonitor/chmonitor/commit/25ee382c3580f845b8ad04dae1e548ed7e431b3f))
* **docs:** version switcher as dropdown menu ([#1983](https://github.com/chmonitor/chmonitor/issues/1983)) ([42e091b](https://github.com/chmonitor/chmonitor/commit/42e091bc63587f437109f5cee6b1014538ede258))
* **env:** centralize all config to single-source .env* files ([#2009](https://github.com/chmonitor/chmonitor/issues/2009)) ([9e921e7](https://github.com/chmonitor/chmonitor/commit/9e921e731d75fb740829265807af6aaa81e8e7c8))
* **explorer:** add Overview tab with per-table summary (size, engine, index, compression, usage) ([#2002](https://github.com/chmonitor/chmonitor/issues/2002)) ([7c18b4a](https://github.com/chmonitor/chmonitor/commit/7c18b4a38856a5abe80b0d20c9a089bda717c37d))
* **health:** add incident system snapshot capture + endpoint ([#2093](https://github.com/chmonitor/chmonitor/issues/2093)) ([a7e462d](https://github.com/chmonitor/chmonitor/commit/a7e462dec131345c53201cd945fb34973a1d2de0)), closes [#2079](https://github.com/chmonitor/chmonitor/issues/2079)
* **health:** add notification adapter layer (pure formatters) ([#2088](https://github.com/chmonitor/chmonitor/issues/2088)) ([da0e5ea](https://github.com/chmonitor/chmonitor/commit/da0e5eaf5bb7ec038d2e65e565a0b79e21f72bbb)), closes [#2076](https://github.com/chmonitor/chmonitor/issues/2076)
* **health:** registry-driven sweep with alert dedup + env thresholds ([#2092](https://github.com/chmonitor/chmonitor/issues/2092)) ([c89576d](https://github.com/chmonitor/chmonitor/commit/c89576dea60a09b9ddce016e563238de411a63d1)), closes [#2077](https://github.com/chmonitor/chmonitor/issues/2077)
* **host-switch:** vXX.yy version, auto-hide metadata, remove demo label, add cloud sign-in note ([#2051](https://github.com/chmonitor/chmonitor/issues/2051)) ([f9202c9](https://github.com/chmonitor/chmonitor/commit/f9202c9e6195c803ae5de8b624b51021b8e5b16d))
* **identity:** provider-agnostic auth identity sync (Clerk adapter) ([#2042](https://github.com/chmonitor/chmonitor/issues/2042)) ([d6169f0](https://github.com/chmonitor/chmonitor/commit/d6169f044cebdb4084e23797cd6ce8f7d5d631d3))
* **insights:** show created date on insight card ([#1996](https://github.com/chmonitor/chmonitor/issues/1996)) ([db8f885](https://github.com/chmonitor/chmonitor/commit/db8f885840cffc1ebfa22d0c39ded41f91149fc6))
* **landing:** add mobile hamburger nav drawer ([#2084](https://github.com/chmonitor/chmonitor/issues/2084)) ([a53bf30](https://github.com/chmonitor/chmonitor/commit/a53bf305415096b4220677df6c25dd8acf1998ce)), closes [#2058](https://github.com/chmonitor/chmonitor/issues/2058)
* **landing:** cloud pricing tiers + dark-mode polish ([#2014](https://github.com/chmonitor/chmonitor/issues/2014)) ([d8c637a](https://github.com/chmonitor/chmonitor/commit/d8c637a4da4d19aed77a0393106afa77c06486dc))
* **landing:** dark mode + toggle, grouped nav, copy polish ([#2010](https://github.com/chmonitor/chmonitor/issues/2010)) ([7fcb374](https://github.com/chmonitor/chmonitor/commit/7fcb3746eef919c119befeb0c7b1f20d4c07ba49))
* **landing:** hand-crafted SVG topology & dependency-graph viz ([#2091](https://github.com/chmonitor/chmonitor/issues/2091)) ([b7bd6d0](https://github.com/chmonitor/chmonitor/commit/b7bd6d013a98b68fc4abaadeaeae93c081ff8ebc)), closes [#2061](https://github.com/chmonitor/chmonitor/issues/2061)
* **landing:** pricing, comparison, SEO, FAQ, changelog, social proof ([#1959](https://github.com/chmonitor/chmonitor/issues/1959)) ([cc6e469](https://github.com/chmonitor/chmonitor/commit/cc6e4697d6120062bae238a114418e96d6b0e001))
* **landing:** redesign Open Graph image ([#2004](https://github.com/chmonitor/chmonitor/issues/2004)) ([ecc72b9](https://github.com/chmonitor/chmonitor/commit/ecc72b9f74a5f2607a89a135cabcf02e48260848))
* **landing:** replace Health screenshots with theme-aware inline viz ([#2085](https://github.com/chmonitor/chmonitor/issues/2085)) ([790077a](https://github.com/chmonitor/chmonitor/commit/790077a2785a28fa38e5390277b5303ba703094c)), closes [#2060](https://github.com/chmonitor/chmonitor/issues/2060)
* **monitoring:** async-insert, RabbitMQ consumers, background schedule pool ([#1969](https://github.com/chmonitor/chmonitor/issues/1969)) ([a098812](https://github.com/chmonitor/chmonitor/commit/a098812907c72775a3fff06c439f51d5c146622c))
* **monitoring:** blob_storage_log view, storage economics, new bg-op cols ([#1962](https://github.com/chmonitor/chmonitor/issues/1962)) ([d848bfd](https://github.com/chmonitor/chmonitor/commit/d848bfd99405fcd07850c14a3b91beaabdd1bf34))
* **monitoring:** CH version detection + Keeper 26.6 deep-dive ([#1961](https://github.com/chmonitor/chmonitor/issues/1961)) ([49e3c35](https://github.com/chmonitor/chmonitor/commit/49e3c35e29bcc036c127974e500c7c9431c57a53))
* **monitoring:** histogram metrics, workload scheduling, OTel spans, index analytics ([#1972](https://github.com/chmonitor/chmonitor/issues/1972)) ([4e934f6](https://github.com/chmonitor/chmonitor/commit/4e934f6d440f102f68b37171c1129f73c918a15a))
* **monitoring:** query diagnostics — error_log/client_agent/query_metric/condition_cache ([#1963](https://github.com/chmonitor/chmonitor/issues/1963)) ([ca4058f](https://github.com/chmonitor/chmonitor/commit/ca4058f5a8173e333f53b7621b79910eab3607fd))
* **nav-user:** show a "Free" badge instead of an "Upgrade →" link ([#2047](https://github.com/chmonitor/chmonitor/issues/2047)) ([603c1b5](https://github.com/chmonitor/chmonitor/commit/603c1b55e099d9efc5b79ef1dd56995fdac76b57))
* **observability:** Sentry error tracking for OSS + Cloud ([#2040](https://github.com/chmonitor/chmonitor/issues/2040)) ([b95d7e8](https://github.com/chmonitor/chmonitor/commit/b95d7e871e51e995d1381a59dc6585c2ec4ef6aa))
* **saas:** add reachable /setup "Connect a host" page ([#2007](https://github.com/chmonitor/chmonitor/issues/2007)) ([3143d35](https://github.com/chmonitor/chmonitor/commit/3143d35ae198c3b26b1338aef9b611927b2fbde8))
* **saas:** CHM_CLOUD_DEMO_HOSTS — narrow public demo to named hosts ([#2013](https://github.com/chmonitor/chmonitor/issues/2013)) ([5aa8227](https://github.com/chmonitor/chmonitor/commit/5aa82274e9cc8e439d834debaa548aa488815c03))
* **saas:** cloud mode with demo hosts, welcome/setup, connection-error help ([#2005](https://github.com/chmonitor/chmonitor/issues/2005)) ([c43f07c](https://github.com/chmonitor/chmonitor/commit/c43f07c2e70743c33e1c5d928e7ec17cd4f69703))
* **security:** add guarded RBAC management ([d723675](https://github.com/chmonitor/chmonitor/commit/d723675a349f2392c9a17d65ae31debb3d90607e))
* **security:** API rate limiting, chart param validation, agent logging ([#1965](https://github.com/chmonitor/chmonitor/issues/1965)) ([1782350](https://github.com/chmonitor/chmonitor/commit/17823503d1a6d6640bc7aa8716f8c36f6271e3c8))
* **settings:** cross-host settings diff + guarded RBAC management ([#1975](https://github.com/chmonitor/chmonitor/issues/1975)) ([d723675](https://github.com/chmonitor/chmonitor/commit/d723675a349f2392c9a17d65ae31debb3d90607e))
* **setup:** clearer docs link on "Connect your ClickHouse" ([#2046](https://github.com/chmonitor/chmonitor/issues/2046)) ([2a1caab](https://github.com/chmonitor/chmonitor/commit/2a1caab03fd1122758fe0b2dc66559616497f4fe))
* **site:** docs homepage as docs overview + landing polish ([#1999](https://github.com/chmonitor/chmonitor/issues/1999)) ([b5e5916](https://github.com/chmonitor/chmonitor/commit/b5e59168a6777f042e11a741fc7c01a7a3507222))
* **telemetry:** collector + default-on opt-out + D1 forever-retention ([#2006](https://github.com/chmonitor/chmonitor/issues/2006)) ([31abb6e](https://github.com/chmonitor/chmonitor/commit/31abb6e0d46c35d9910eb7370609f9fc2139830f))
* **ui:** add Marker + Attachment chat components, Rhea theme, shimmer loader ([#2048](https://github.com/chmonitor/chmonitor/issues/2048)) ([5c6927b](https://github.com/chmonitor/chmonitor/commit/5c6927b2a6cc20d7b28eeafd13cb9e0e605d99b7))
* **ui:** add svgl.app brand logos for AI provider selector ([#2053](https://github.com/chmonitor/chmonitor/issues/2053)) ([55b5eb2](https://github.com/chmonitor/chmonitor/commit/55b5eb2fb18763da73cfecc4b90cfaecf9b5b2f2))
* **ui:** shadcn chat components, Rhea theme, interactive docs GrantBuilder ([#2049](https://github.com/chmonitor/chmonitor/issues/2049)) ([74eb2fd](https://github.com/chmonitor/chmonitor/commit/74eb2fd22e29808a4d3b44a669a8fb31d8613a00))
* **ux:** consistent global time-range, query favorites, bulk explain ([#1973](https://github.com/chmonitor/chmonitor/issues/1973)) ([dbd14b5](https://github.com/chmonitor/chmonitor/commit/dbd14b57048c0d78e793ba99135ba85aa5b8f1bf))
* **ux:** multi-cluster fleet view, log severity/search, command palette ([#1974](https://github.com/chmonitor/chmonitor/issues/1974)) ([bdb0073](https://github.com/chmonitor/chmonitor/commit/bdb0073c9745a3df5b08b33f7a3984b8eca75c22))


### 🐛 Bug Fixes

* **about:** sync src/package.json version with release-please ([#2052](https://github.com/chmonitor/chmonitor/issues/2052)) ([e774c7a](https://github.com/chmonitor/chmonitor/commit/e774c7a5ea29bdda809851f61106b36bed02edd7))
* **agent:** add outermost error boundary to /api/v1/agent so setup throws render as error cards ([#2170](https://github.com/chmonitor/chmonitor/issues/2170)) ([440e451](https://github.com/chmonitor/chmonitor/commit/440e4519db83abd33af396c5e65806ef950f3859))
* **billing:** correct org seat cap off-by-one in Clerk webhook ([#2098](https://github.com/chmonitor/chmonitor/issues/2098)) ([45d253f](https://github.com/chmonitor/chmonitor/commit/45d253f90014bb89413a72c59505be14332c42c9)), closes [#2070](https://github.com/chmonitor/chmonitor/issues/2070)
* **billing:** prune retention by billing owner, not raw user_id ([#2112](https://github.com/chmonitor/chmonitor/issues/2112)) ([b04c69a](https://github.com/chmonitor/chmonitor/commit/b04c69a728f7ca111375850c750044ea9941b4c5))
* **billing:** pull entitlement from Polar (resilient) + provision CHM_CLOUD_D1 ([#2022](https://github.com/chmonitor/chmonitor/issues/2022)) ([f329401](https://github.com/chmonitor/chmonitor/commit/f32940173ce2d5cc50e22a5b933f7a3bd414d46b))
* **billing:** registry-driven "beta included" plan matrix + doc/naming cleanup ([#2100](https://github.com/chmonitor/chmonitor/issues/2100)) ([7d384a5](https://github.com/chmonitor/chmonitor/commit/7d384a56f5c60c63ad61461258e15e1ecfd568f1)), closes [#2075](https://github.com/chmonitor/chmonitor/issues/2075)
* **billing:** resolve BE-2..BE-6 edge cases from epic [#2097](https://github.com/chmonitor/chmonitor/issues/2097) ([#2130](https://github.com/chmonitor/chmonitor/issues/2130)) ([ccae7c1](https://github.com/chmonitor/chmonitor/commit/ccae7c14b575bebf696bf06d3e4b77042351c8c7))
* **billing:** route active subscribers to portal for plan changes ([#2028](https://github.com/chmonitor/chmonitor/issues/2028)) ([4244cd8](https://github.com/chmonitor/chmonitor/commit/4244cd85cbe6e3a9f480aab12a83b808d1f4c948))
* **billing:** route active subscribers to portal for plan changes ([#2031](https://github.com/chmonitor/chmonitor/issues/2031)) ([9bc76ac](https://github.com/chmonitor/chmonitor/commit/9bc76ac253cd4d2a1a535f73e4ce9cd41380a13a))
* **blog:** change v0.3 post URL to /v0.3/ ([#2030](https://github.com/chmonitor/chmonitor/issues/2030)) ([65e88af](https://github.com/chmonitor/chmonitor/commit/65e88af2389fefcab0ce5c482aea5920154e1490))
* **charts:** guard wide query_log scans with max_execution_time + clamp lastHours ([#2109](https://github.com/chmonitor/chmonitor/issues/2109)) ([4686ab0](https://github.com/chmonitor/chmonitor/commit/4686ab0010d29b5738806b38b15c523e2d0f59dd))
* **ci:** pin rust-toolchain to real 1.94.0 (revert bogus 1.100.0) ([#1991](https://github.com/chmonitor/chmonitor/issues/1991)) ([9500241](https://github.com/chmonitor/chmonitor/commit/9500241b29ea4c3828787dcf6d9bee700e24155a))
* **cloud:** stop signed-in zero-connection users seeing demo host data ([#2171](https://github.com/chmonitor/chmonitor/issues/2171)) ([ab4c344](https://github.com/chmonitor/chmonitor/commit/ab4c3442684db43fc1d77a5c10a02dadd762d398))
* **dashboard:** route no-host users to /setup; tidy sidebar first-run UX ([#2017](https://github.com/chmonitor/chmonitor/issues/2017)) ([d9c3657](https://github.com/chmonitor/chmonitor/commit/d9c3657831a19bb50e24e36f841f9374ee461ecf))
* **deploy:** emit concrete mode vars so cloud anon read-only demo works ([#2012](https://github.com/chmonitor/chmonitor/issues/2012)) ([d68d3e2](https://github.com/chmonitor/chmonitor/commit/d68d3e2b60144c0039f01d3bd7a9dea313f41ee0))
* **deps:** update dependency astro to v7 ([#1992](https://github.com/chmonitor/chmonitor/issues/1992)) ([fd1669e](https://github.com/chmonitor/chmonitor/commit/fd1669e0346333e3f8a4b941758c937db231b911))
* **deps:** update dependency fumadocs-twoslash to v3 ([#1993](https://github.com/chmonitor/chmonitor/issues/1993)) ([e7be18d](https://github.com/chmonitor/chmonitor/commit/e7be18d502048633d573d6409b77e0e0bbf01b5a))
* **deps:** update dependency lucide-react to v1 ([#1994](https://github.com/chmonitor/chmonitor/issues/1994)) ([e3193b0](https://github.com/chmonitor/chmonitor/commit/e3193b03fe30fe17dfe25fdeedbf8dd2f08296d9))
* **docs:** correct deploy/env-var drift + add build-vs-runtime guide ([#1956](https://github.com/chmonitor/chmonitor/issues/1956)) ([2ddf854](https://github.com/chmonitor/chmonitor/commit/2ddf8540d34e873d68ebe8163f275fa497f7f276))
* **docs:** restore Deploy & Operate tab (add tab landings) ([#1986](https://github.com/chmonitor/chmonitor/issues/1986)) ([7d00720](https://github.com/chmonitor/chmonitor/commit/7d00720d2d6a1f83880d9f4a86428d187fd7506c))
* **health:** harden webhook proxy against SSRF ([#2089](https://github.com/chmonitor/chmonitor/issues/2089)) ([1633f7a](https://github.com/chmonitor/chmonitor/commit/1633f7ae0419d3fc22658da51c9bd7a6df8c2cc5))
* **health:** persist alert escalation state and add recovery dispatch ([#2090](https://github.com/chmonitor/chmonitor/issues/2090)) ([55126de](https://github.com/chmonitor/chmonitor/commit/55126de812752e667afa0705323816e456511cc4)), closes [#2080](https://github.com/chmonitor/chmonitor/issues/2080)
* **heatmap:** prevent error 1016 on year-long query_log scan ([#2050](https://github.com/chmonitor/chmonitor/issues/2050)) ([ec86491](https://github.com/chmonitor/chmonitor/commit/ec86491bcd168b2e8dae3e3f8a00ad2242e2e477))
* **insights:** skip LLM enrichment on auto-generate to cut cost ([#2188](https://github.com/chmonitor/chmonitor/issues/2188)) ([0b449ef](https://github.com/chmonitor/chmonitor/commit/0b449efcc7e6496a752f9d41f5385d7fdde4a08b))
* **landing:** add @astrojs/sitemap to lockfile ([#1964](https://github.com/chmonitor/chmonitor/issues/1964)) ([bda9051](https://github.com/chmonitor/chmonitor/commit/bda90514967c5d109f9c1a75cc433606a89e363a))
* **landing:** add page h1s and tighten copy on marketing pages ([#2086](https://github.com/chmonitor/chmonitor/issues/2086)) ([b005073](https://github.com/chmonitor/chmonitor/commit/b005073e39de091d9f79bf136091cf91e31c1cc5)), closes [#2062](https://github.com/chmonitor/chmonitor/issues/2062)
* **landing:** badge spacing + equal-height pricing headings ([#2016](https://github.com/chmonitor/chmonitor/issues/2016)) ([560422b](https://github.com/chmonitor/chmonitor/commit/560422b1ad4d869216997009e8a2357ae6133585))
* **landing:** correct cd dir in deploy install snippets ([#2082](https://github.com/chmonitor/chmonitor/issues/2082)) ([4296ceb](https://github.com/chmonitor/chmonitor/commit/4296ceb0c99ccb82b1bc118b1a635de27cb5fb38)), closes [#2059](https://github.com/chmonitor/chmonitor/issues/2059)
* **landing:** equal-height pricing cards ([#1998](https://github.com/chmonitor/chmonitor/issues/1998)) ([b59d9ef](https://github.com/chmonitor/chmonitor/commit/b59d9ef2753965984380d1c4e663590ef2747e67))
* **landing:** remove duplicate $ on struck-through yearly price ([#2044](https://github.com/chmonitor/chmonitor/issues/2044)) ([39c650b](https://github.com/chmonitor/chmonitor/commit/39c650b16a32694a8b93a6e5801195dc2d6fe421))
* **landing:** render gallery screenshots + add Features jump menu ([#2134](https://github.com/chmonitor/chmonitor/issues/2134)) ([0d4537c](https://github.com/chmonitor/chmonitor/commit/0d4537c23dbd8e3f59b68d3fea581318bb31814d))
* **landing:** standardize pricing CTAs and derive annual savings copy ([#2083](https://github.com/chmonitor/chmonitor/issues/2083)) ([d7cd1c6](https://github.com/chmonitor/chmonitor/commit/d7cd1c628fad1c3e8f0d23fc89e65404d7ab7db6))
* **landing:** unstretch feature screenshots + compact community & pricing ([#2168](https://github.com/chmonitor/chmonitor/issues/2168)) ([b29e4c8](https://github.com/chmonitor/chmonitor/commit/b29e4c8e601a4725d5b3bbadb6004963021770e3))
* **query-config:** sync declarative catalog parity for merges/mutations/part-info ([#1966](https://github.com/chmonitor/chmonitor/issues/1966)) ([25f283d](https://github.com/chmonitor/chmonitor/commit/25f283d81c550c3ef4b45b9dd0cdec5acd1b9f38))
* **query:** edge-case fixes Q-B..Q-E for [#2096](https://github.com/chmonitor/chmonitor/issues/2096) ([#2129](https://github.com/chmonitor/chmonitor/issues/2129)) ([74ddb65](https://github.com/chmonitor/chmonitor/commit/74ddb6574025632b38f92fdade2fe8d8b7986c45))
* **routes:** register OG metadata for blob-storage-log, storage-economics, query-condition-cache ([#1968](https://github.com/chmonitor/chmonitor/issues/1968)) ([3f24339](https://github.com/chmonitor/chmonitor/commit/3f243392a2bbab09ced83694b48081f9e39469f6))
* **rust:** return errors instead of panicking on bad input ([#2165](https://github.com/chmonitor/chmonitor/issues/2165)) ([4469f64](https://github.com/chmonitor/chmonitor/commit/4469f6495b67f8f75663df0a0a837e4a92c91f75))
* **security:** gate anonymous writes on settings + insights generate ([#2107](https://github.com/chmonitor/chmonitor/issues/2107)) ([8fde649](https://github.com/chmonitor/chmonitor/commit/8fde64939a8bd4122bc5dee84b79766970903041))
* **security:** guard non-v1 mutating routes against anonymous access ([#2110](https://github.com/chmonitor/chmonitor/issues/2110)) ([9ec2b2d](https://github.com/chmonitor/chmonitor/commit/9ec2b2de1347e23628858728d4e4d0d7d3be4d5e))
* **security:** harden MCP custom-server SSRF guard ([#2113](https://github.com/chmonitor/chmonitor/issues/2113)) ([edb54c3](https://github.com/chmonitor/chmonitor/commit/edb54c3872e646a64866fa5c4db88ab21e6ab77c))
* **security:** per-identity agent rate limit, withQueryParams escaping, least-privilege docs ([#2131](https://github.com/chmonitor/chmonitor/issues/2131)) ([4f9b92d](https://github.com/chmonitor/chmonitor/commit/4f9b92de86644023d7e08d9672d7dff0e0e9d185))
* **skills:** allowlist domain skills in registry generator to prevent leak ([#2161](https://github.com/chmonitor/chmonitor/issues/2161)) ([e6333a4](https://github.com/chmonitor/chmonitor/commit/e6333a4bf16471a6974e48ffa2090623da9fcc9f))


### ⚡ Performance

* **agent:** extend prompt caching to AnyRouter Anthropic path ([#2193](https://github.com/chmonitor/chmonitor/issues/2193)) ([38fc36d](https://github.com/chmonitor/chmonitor/commit/38fc36d99723d20ebcde55438375787d260eb991))
* **billing:** negative-cache free users' Polar entitlement reads ([#2032](https://github.com/chmonitor/chmonitor/issues/2032)) ([690be21](https://github.com/chmonitor/chmonitor/commit/690be21bb14c089a6d4f30102a292cccb0edf335))
* **clickhouse-client:** skip eager JSON.stringify & config redaction in hot path ([#2194](https://github.com/chmonitor/chmonitor/issues/2194)) ([cba2ac2](https://github.com/chmonitor/chmonitor/commit/cba2ac2153aa3600765356ad7862dc6de08335d2)), closes [#2174](https://github.com/chmonitor/chmonitor/issues/2174)
* **feature-permissions:** memoize AppConfig per isolate ([#2190](https://github.com/chmonitor/chmonitor/issues/2190)) ([c907f04](https://github.com/chmonitor/chmonitor/commit/c907f04feee9812ab48202ca2e7c0c057c1285ad))
* **query:** cap retries on non-critical always-on polls ([#2180](https://github.com/chmonitor/chmonitor/issues/2180)) ([#2191](https://github.com/chmonitor/chmonitor/issues/2191)) ([fff9b75](https://github.com/chmonitor/chmonitor/commit/fff9b75c0d361145897c94cd1718c84382b37fdd))
* **swr:** make always-mounted polling hooks visibility-aware ([#2189](https://github.com/chmonitor/chmonitor/issues/2189)) ([5422166](https://github.com/chmonitor/chmonitor/commit/5422166954e548aeffb74c35252f5fae6ae5fefc))


### ♻️ Refactoring

* **billing:** centralize pricing + AI message model, self-host fonts ([#2036](https://github.com/chmonitor/chmonitor/issues/2036)) ([472358d](https://github.com/chmonitor/chmonitor/commit/472358d53721ae12df8aa13a3f9e92128572a746))
* **config:** CHM_DEPLOYMENT_MODE — simpler env config + OSS-clean repo ([#2011](https://github.com/chmonitor/chmonitor/issues/2011)) ([15e4a85](https://github.com/chmonitor/chmonitor/commit/15e4a8578d9c2e3a340b6d67251029a616466988))
* **deploy:** single-source wrangler name/routes + mode-default matrix ([#2111](https://github.com/chmonitor/chmonitor/issues/2111)) ([4b58f97](https://github.com/chmonitor/chmonitor/commit/4b58f97ec8bbaa0e02097839878acc55b4ebbd98))
* **docs:** simplify sidebar nav dropdowns + finish rebrand misses ([#2001](https://github.com/chmonitor/chmonitor/issues/2001)) ([45d3223](https://github.com/chmonitor/chmonitor/commit/45d32230373a2829355a16c84708ac5545f5d5c7))
* **health:** use shared classifyValue for severity thresholds ([#2087](https://github.com/chmonitor/chmonitor/issues/2087)) ([65ada4a](https://github.com/chmonitor/chmonitor/commit/65ada4a2d34fca9561ec6952326b0a61467f9010)), closes [#2081](https://github.com/chmonitor/chmonitor/issues/2081)
* **insights:** split insights-settings-form into section sub-forms ([#2108](https://github.com/chmonitor/chmonitor/issues/2108)) ([74753b9](https://github.com/chmonitor/chmonitor/commit/74753b931a892ccea20d34ac6bf4712964867f1c)), closes [#2069](https://github.com/chmonitor/chmonitor/issues/2069)
* **saas:** share isServerHost helper; dedup demo badge + docs footer ([#2008](https://github.com/chmonitor/chmonitor/issues/2008)) ([3d4be45](https://github.com/chmonitor/chmonitor/commit/3d4be45c000e10fd1da4ffe78c11798bc8d42ef2))
* **security:** split management route into dedicated components ([#2105](https://github.com/chmonitor/chmonitor/issues/2105)) ([a066336](https://github.com/chmonitor/chmonitor/commit/a066336de02f670afa329faf0ed1bb30d0da43e1)), closes [#2068](https://github.com/chmonitor/chmonitor/issues/2068)

## [0.2.11](https://github.com/chmonitor/chmonitor/compare/v0.2.10...v0.2.11) (2026-06-23)


### ✨ Features

* **agent:** persist MCP server config to localStorage ([#1833](https://github.com/chmonitor/chmonitor/issues/1833)) ([723f7b3](https://github.com/chmonitor/chmonitor/commit/723f7b33b65420ecb607ebb843bff4efab6dad67))
* **ai-insights:** redesign panel + persist & auto-load insights + settings link ([#1819](https://github.com/chmonitor/chmonitor/issues/1819)) ([bc9d633](https://github.com/chmonitor/chmonitor/commit/bc9d633bb7163890d8b2a88fde35ef0d508b4f30))
* **alerts:** browser notifications on by default (out-of-box, opt-out) ([#1858](https://github.com/chmonitor/chmonitor/issues/1858)) ([6a21a28](https://github.com/chmonitor/chmonitor/commit/6a21a2846d7ead4e15c5aba5f9120816408ff81c))
* **auth:** add 'trusted' reverse-proxy auth mode with forwarded identity ([#1755](https://github.com/chmonitor/chmonitor/issues/1755)) ([094391a](https://github.com/chmonitor/chmonitor/commit/094391a60df8c99dd0fc371c85932c32e85de587))
* **auth:** show "via trusted proxy" source label in sidebar user menu ([#1824](https://github.com/chmonitor/chmonitor/issues/1824)) ([3193f89](https://github.com/chmonitor/chmonitor/commit/3193f895998e1d2bce4393d213c2bc3bfda9803b))
* **expensive-queries:** total-time sort, metric bars, and cluster-load summary ([#1827](https://github.com/chmonitor/chmonitor/issues/1827)) ([f7d3830](https://github.com/chmonitor/chmonitor/commit/f7d3830bcc28f1e0f1b8e9922a8f3654249b1515))
* **explain:** syntax highlighting, FORMAT/semicolon tolerance, multi-query tabs ([#1826](https://github.com/chmonitor/chmonitor/issues/1826)) ([41e8e8b](https://github.com/chmonitor/chmonitor/commit/41e8e8bc984bd5ee3d7979c717ff9af9c90d28e3))
* **insights-settings:** redesign page — searchable model picker w/ provider icons + docs links ([#1820](https://github.com/chmonitor/chmonitor/issues/1820)) ([8be8555](https://github.com/chmonitor/chmonitor/commit/8be8555133ca8ea9b6c393b19b615e760ce3255f))
* **insights:** add AI insights panel to /insights page, merge plans into docs ([2ba9fe4](https://github.com/chmonitor/chmonitor/commit/2ba9fe49180c9fe917009363a044378f2d3514ea))
* **insights:** AI Insights settings page + panel link, wired into generation ([#1782](https://github.com/chmonitor/chmonitor/issues/1782)) ([6bfd0aa](https://github.com/chmonitor/chmonitor/commit/6bfd0aa34d6eb37af5d9ecbd595890be17a9a152))
* **insights:** configurable AI insight generation (model, prompt style, enrichment) ([#1767](https://github.com/chmonitor/chmonitor/issues/1767)) ([8ef2977](https://github.com/chmonitor/chmonitor/commit/8ef2977a186dd4a5b1cd24c270acb2e6ed4cf3c8))
* **insights:** global AI Insights header popover on every page ([#1783](https://github.com/chmonitor/chmonitor/issues/1783)) ([c04f2fa](https://github.com/chmonitor/chmonitor/commit/c04f2fa1653d3e4add070e4c1259dc0798f9d6da))
* **insights:** pluggable AI Insights storage backends ([#1797](https://github.com/chmonitor/chmonitor/issues/1797)) ([7cdd146](https://github.com/chmonitor/chmonitor/commit/7cdd146a6d175aad8d74c185c5b2858896b1a08b))
* **insights:** preview generation with current settings on the settings page ([#1786](https://github.com/chmonitor/chmonitor/issues/1786)) ([039a5d2](https://github.com/chmonitor/chmonitor/commit/039a5d2c6dae1312dd290fb6d77e9dcf7075c9ec))
* **insights:** redesign settings — templates, icon grid, side-by-side live example ([#1790](https://github.com/chmonitor/chmonitor/issues/1790)) ([5f2e3dc](https://github.com/chmonitor/chmonitor/commit/5f2e3dc5e2cd78480b94faaba54d81077e4e55c7))
* **insights:** surface enrichment availability + default model in settings ([#1787](https://github.com/chmonitor/chmonitor/issues/1787)) ([463c825](https://github.com/chmonitor/chmonitor/commit/463c8255e3da190487f75a84ba8b448eb29f7029))
* **seo:** complete docs icon set + add robots.txt to docs & dashboard ([#1837](https://github.com/chmonitor/chmonitor/issues/1837)) ([0062a09](https://github.com/chmonitor/chmonitor/commit/0062a09d7c49ab5dad549c4f13f4a708154d0e5a))
* **seo:** keyword-rich descriptions + schema.org structured data ([#1838](https://github.com/chmonitor/chmonitor/issues/1838)) ([e4f832f](https://github.com/chmonitor/chmonitor/commit/e4f832f00c442a9791384788f5a467afeff21ba2))
* **sql-console:** multi-query results, database picker, tree sidebar, buttons below editor ([#1822](https://github.com/chmonitor/chmonitor/issues/1822)) ([e5de0a8](https://github.com/chmonitor/chmonitor/commit/e5de0a878e17af878870fd9567f36de17ac5a603))
* **ui:** overview design pass — palette, cards, chart colors, heatmap ([#1836](https://github.com/chmonitor/chmonitor/issues/1836)) ([b148009](https://github.com/chmonitor/chmonitor/commit/b14800987ecee5663df5886a9c12c0f8c56e1a34))


### 🐛 Bug Fixes

* **a11y:** add aria-labels to icon-only buttons ([#1874](https://github.com/chmonitor/chmonitor/issues/1874)) ([cf930ab](https://github.com/chmonitor/chmonitor/commit/cf930abafca2a2456a1821108eb17ebb0b97e1f7))
* **agent-api:** gate unconditional debug logs behind AGENT_DEBUG_LOGS ([#1791](https://github.com/chmonitor/chmonitor/issues/1791)) ([e15cd7a](https://github.com/chmonitor/chmonitor/commit/e15cd7a5653e6d4dda55c5182fc2067a76a2b655))
* **agent:** explain_query use EXPLAIN PLAN indexes=1 for indexes mode ([#1781](https://github.com/chmonitor/chmonitor/issues/1781)) ([25795e5](https://github.com/chmonitor/chmonitor/commit/25795e5b6c76f79b705e1d03d55d66ff0588d90d))
* **agent:** explore_table_schema query valid system.parts columns ([#1780](https://github.com/chmonitor/chmonitor/issues/1780)) ([e8d6f6c](https://github.com/chmonitor/chmonitor/commit/e8d6f6cb1e4b897427ba42ccb18dfa53668ddadb))
* **agents:** wire MCP panel status to real /api/v1/mcp/info data ([#1831](https://github.com/chmonitor/chmonitor/issues/1831)) ([03ca2d8](https://github.com/chmonitor/chmonitor/commit/03ca2d858515256e3549bbe1fc48678d2c90f2ff))
* **api:** gate /api/health metadata on genuine auth, not public-read ([#1834](https://github.com/chmonitor/chmonitor/issues/1834)) ([a61dfc6](https://github.com/chmonitor/chmonitor/commit/a61dfc67120d11e320d613d71c52ec4e040cbee9))
* **api:** harden actions/explain/explorer input & output handling ([#1785](https://github.com/chmonitor/chmonitor/issues/1785)) ([4f1b4ea](https://github.com/chmonitor/chmonitor/commit/4f1b4ea6ef8f90b7058816c48e2c388acf32ac85))
* **api:** hide deployment metadata from anonymous /api/health callers ([#1829](https://github.com/chmonitor/chmonitor/issues/1829)) ([f0905ee](https://github.com/chmonitor/chmonitor/commit/f0905eef41fb9ae50169de35b31749d860c03cbc))
* **api:** reject negative and fractional hostId at route boundary ([#1760](https://github.com/chmonitor/chmonitor/issues/1760)) ([214389c](https://github.com/chmonitor/chmonitor/commit/214389c094a0b664013c61241f5f9c3489070e09))
* **api:** return 503/504 for unreachable ClickHouse upstream, not 500 ([#1840](https://github.com/chmonitor/chmonitor/issues/1840)) ([2064493](https://github.com/chmonitor/chmonitor/commit/2064493edb200585f9ab2d5f11aca6df7ba90cd1))
* **api:** return 503/504 for unreachable ClickHouse upstream, not 500 ([#1841](https://github.com/chmonitor/chmonitor/issues/1841)) ([1412df1](https://github.com/chmonitor/chmonitor/commit/1412df1092a9eea440ace7023d2caf8034cafb14))
* **auth:** gate sidebar identity on runtime auth provider, not build-time ([#1812](https://github.com/chmonitor/chmonitor/issues/1812)) ([ee77b94](https://github.com/chmonitor/chmonitor/commit/ee77b94750ca968ffaa819d070f2f41599261a3c))
* **ci:** label apps/dashboard as 'app: dashboard', not legacy ([#1886](https://github.com/chmonitor/chmonitor/issues/1886)) ([3949b3a](https://github.com/chmonitor/chmonitor/commit/3949b3ae14bace0346e1a37f2447800d5c167633))
* **ci:** retry transient Cloudflare 10215 conflict when setting worker secrets ([#1896](https://github.com/chmonitor/chmonitor/issues/1896)) ([d7d2872](https://github.com/chmonitor/chmonitor/commit/d7d287219101d6536a25f647a20a52db79b046a0))
* **ci:** skip dashboard deploy steps for dependabot PRs ([#1835](https://github.com/chmonitor/chmonitor/issues/1835)) ([bcc1fc8](https://github.com/chmonitor/chmonitor/commit/bcc1fc8cee194040821225dcb834c98ab2f90177)), closes [#1809](https://github.com/chmonitor/chmonitor/issues/1809)
* **clickhouse-client:** default to web client on all runtimes (Docker fix) ([#1752](https://github.com/chmonitor/chmonitor/issues/1752)) ([a1970ed](https://github.com/chmonitor/chmonitor/commit/a1970ed0557aac7ff1fe6b63e9553e583bcf5536))
* **clickhouse-client:** honor versioned queryConfig.sql[] in fetchJsonEachRowAsNormalizedJson ([#1806](https://github.com/chmonitor/chmonitor/issues/1806)) ([b1fb977](https://github.com/chmonitor/chmonitor/commit/b1fb9770950d903661905f5c3dc78d2c3aa8a340))
* **dashboard-storage:** remove dead [@ts-expect-error](https://github.com/ts-expect-error) directives ([7f420ae](https://github.com/chmonitor/chmonitor/commit/7f420ae265807d3cabbb012edd06c9d831adfdb3))
* **dashboard:** repair dev-mode crashes + UI/UX audit a11y/error fixes ([#1814](https://github.com/chmonitor/chmonitor/issues/1814)) ([fc2e66d](https://github.com/chmonitor/chmonitor/commit/fc2e66d2115e808e1e8513b6b993a4a2b67faebf))
* **insights:** render generated insights immediately, independent of persistence ([#1792](https://github.com/chmonitor/chmonitor/issues/1792)) ([6855eb8](https://github.com/chmonitor/chmonitor/commit/6855eb890ad2ff56d81ab61974253d07105a917a))
* **lint:** apply biome auto-fixes to test files ([9efa76f](https://github.com/chmonitor/chmonitor/commit/9efa76f99c2c566be6415fe9d622685eaa9dc021))
* **mcp:** secure-by-default — deny anonymous access unless CHM_MCP_PUBLIC=true ([#1830](https://github.com/chmonitor/chmonitor/issues/1830)) ([5109f56](https://github.com/chmonitor/chmonitor/commit/5109f5681fd70b7523e7c53e90ba7b119533f72a))
* **mutations:** redesign sparse summary cards with denser hierarchy + empty state ([#1817](https://github.com/chmonitor/chmonitor/issues/1817)) ([1e612f1](https://github.com/chmonitor/chmonitor/commit/1e612f17a823b37552c17da463341c02d0beac51))
* **query-config:** query-metric-log 500 on modern ClickHouse (aggregate alias in WHERE) ([#1815](https://github.com/chmonitor/chmonitor/issues/1815)) ([32d2d34](https://github.com/chmonitor/chmonitor/commit/32d2d34c7953473df7c999853177850b79fbed6a))
* **query-config:** query-metric-log 500 on modern ClickHouse (aggregate alias in WHERE) ([#1816](https://github.com/chmonitor/chmonitor/issues/1816)) ([72544d0](https://github.com/chmonitor/chmonitor/commit/72544d0de712ae3af2c3e57ec14b9c9a668d7acc))
* **security:** constant-time CRON_SECRET comparison in health-sweep ([#1893](https://github.com/chmonitor/chmonitor/issues/1893)) ([72f93b2](https://github.com/chmonitor/chmonitor/commit/72f93b23379b24b4e4a422e4f3a30908765d74ea))
* **security:** redact ClickHouse error details from action API responses ([#1894](https://github.com/chmonitor/chmonitor/issues/1894)) ([6f20ae9](https://github.com/chmonitor/chmonitor/commit/6f20ae933d916adb01472ee189050fb155271cba))
* **seo:** inject JSON-LD via effect to avoid hydration mismatch ([#1839](https://github.com/chmonitor/chmonitor/issues/1839)) ([f0da6bc](https://github.com/chmonitor/chmonitor/commit/f0da6bc9b4e94fcd4baa3fe6631311e3292eba7c))
* **sql-builder:** add splitSqlStatements source for orphaned test on main ([#1821](https://github.com/chmonitor/chmonitor/issues/1821)) ([c4355ba](https://github.com/chmonitor/chmonitor/commit/c4355bad43c408d5a0929bc80c8596b7b7461b52))
* **sql-builder:** only strip trailing FORMAT for known ClickHouse formats ([#1828](https://github.com/chmonitor/chmonitor/issues/1828)) ([a5fded5](https://github.com/chmonitor/chmonitor/commit/a5fded54dac1e1cd70fff42c68d41a39f1d25bb2))
* **sql-validator:** stop rejecting legitimate read-only queries ([#1758](https://github.com/chmonitor/chmonitor/issues/1758)) ([ee4894b](https://github.com/chmonitor/chmonitor/commit/ee4894be88fa684053ab44326fb79f3871965289))
* **ui:** align chart skeleton min-height to loaded chart to cut CLS ([#1865](https://github.com/chmonitor/chmonitor/issues/1865)) ([8adc563](https://github.com/chmonitor/chmonitor/commit/8adc5636c0fcd59d2f14b21aa435247a3bad44c2))
* **ui:** prevent mobile horizontal overflow on toolbar + explain tabs ([#1864](https://github.com/chmonitor/chmonitor/issues/1864)) ([9eb5216](https://github.com/chmonitor/chmonitor/commit/9eb5216eb042ba9d63ac9c430e5e245ee62e992f))
* **ui:** tabular-nums on live/columnar numeric displays ([#1875](https://github.com/chmonitor/chmonitor/issues/1875)) ([9713041](https://github.com/chmonitor/chmonitor/commit/9713041cc6b6f0141c618fa0ede32538bc739ac1))


### ⚡ Performance

* **charts:** lazy-load chart-error diagnostics dialog (react-markdown) ([#1877](https://github.com/chmonitor/chmonitor/issues/1877)) ([1a5fb4a](https://github.com/chmonitor/chmonitor/commit/1a5fb4ae817fb9e6f46c5b5c99dc1d66d72b8872))
* **charts:** use REFRESH_INTERVAL presets for refresh intervals ([#1772](https://github.com/chmonitor/chmonitor/issues/1772)) ([#1811](https://github.com/chmonitor/chmonitor/issues/1811)) ([4192e50](https://github.com/chmonitor/chmonitor/commit/4192e50286f4c49eac98b2871ab63007acdaf9e0))
* **data-table:** memoize render-path allocations ([#1771](https://github.com/chmonitor/chmonitor/issues/1771)) ([#1810](https://github.com/chmonitor/chmonitor/issues/1810)) ([72c6273](https://github.com/chmonitor/chmonitor/commit/72c6273873c123cb205c1bc55105f07599e808e5))
* **keeper:** memoize cluster grouping + React.memo NodeCard ([#1876](https://github.com/chmonitor/chmonitor/issues/1876)) ([332252d](https://github.com/chmonitor/chmonitor/commit/332252d4b913007390f8d0a6d3ff2cd876350282))
* **overview:** memoize OverviewChart and tab chart filters ([#1895](https://github.com/chmonitor/chmonitor/issues/1895)) ([5be08c4](https://github.com/chmonitor/chmonitor/commit/5be08c4b002a0eb7107acd94f3dd4d2c9871921b))
* **running-queries:** memoize chart transforms with useMemo ([#1857](https://github.com/chmonitor/chmonitor/issues/1857)) ([1595ed1](https://github.com/chmonitor/chmonitor/commit/1595ed1d279a9371842709c3bcb39e78a7499769))


### ♻️ Refactoring

* **charts:** collapse charts to compact row instead of hiding ([#1818](https://github.com/chmonitor/chmonitor/issues/1818)) ([3547aa1](https://github.com/chmonitor/chmonitor/commit/3547aa184ab3beeacd29ca9c494ec4fbbc106309))
* **charts:** use REFRESH_INTERVAL constant in data-freshness ([#1799](https://github.com/chmonitor/chmonitor/issues/1799)) ([#1801](https://github.com/chmonitor/chmonitor/issues/1801)) ([359c450](https://github.com/chmonitor/chmonitor/commit/359c450b57324c1d616a8157b71bb634ce051b03))
* **clickhouse-client:** remove dead query() helper (Workers trap) ([#1789](https://github.com/chmonitor/chmonitor/issues/1789)) ([bb02046](https://github.com/chmonitor/chmonitor/commit/bb0204604f0135e474cbe17b5c09df66a03854aa))
* dedup formatDuration + tighten data-table types (review-ready, supersedes [#1823](https://github.com/chmonitor/chmonitor/issues/1823)) ([#1825](https://github.com/chmonitor/chmonitor/issues/1825)) ([5f14b25](https://github.com/chmonitor/chmonitor/commit/5f14b254e1283779ec57885b359b4c261eabedf5))
* **docs:** replace custom theme with native Astro Starlight ([#1757](https://github.com/chmonitor/chmonitor/issues/1757)) ([32b2841](https://github.com/chmonitor/chmonitor/commit/32b28418f48d4fd871f3ff34a1ad0e59bed30ebe))
* **insights:** redesign insight card with tinted icon box ([978e011](https://github.com/chmonitor/chmonitor/commit/978e0114a7b722b3f5c2aae78ab108bbc544b866))
* remove deprecated variants property from QueryConfig type schema ([#1765](https://github.com/chmonitor/chmonitor/issues/1765)) ([14a5ff4](https://github.com/chmonitor/chmonitor/commit/14a5ff4d8d015b06fbe3debdf409b614b66e6634))

## [0.2.10](https://github.com/chmonitor/chmonitor/compare/v0.2.9...v0.2.10) (2026-06-18)


### ✨ Features

* **agent:** add AgentState as a conversation-history backend option ([#1673](https://github.com/chmonitor/chmonitor/issues/1673)) ([9080602](https://github.com/chmonitor/chmonitor/commit/90806029d694550188690c022694df550a196b2f))
* **agent:** add scatter/radial/bar-list chart types to chat visualization ([#1658](https://github.com/chmonitor/chmonitor/issues/1658)) ([a9b8a3f](https://github.com/chmonitor/chmonitor/commit/a9b8a3f4e190e5b647fd25865a9d06cc5de7c8f6))
* **agent:** expand skill library with 9 new skills ([#1655](https://github.com/chmonitor/chmonitor/issues/1655)) ([3accc86](https://github.com/chmonitor/chmonitor/commit/3accc861121f0a3e9ed5749e0b952588e36efc74))
* **agent:** route AnyRouter upstream through @anyr/ai-sdk-provider ([#1682](https://github.com/chmonitor/chmonitor/issues/1682)) ([eec305e](https://github.com/chmonitor/chmonitor/commit/eec305e5cdad133dbcba1941732128a5d22151fc))
* **agent:** route prod conversations to AgentState backend ([#1731](https://github.com/chmonitor/chmonitor/issues/1731)) ([cf15bbb](https://github.com/chmonitor/chmonitor/commit/cf15bbb9286bc62d9db284cc671347abffd64ba8))
* **auth:** add SSO/SAML scaffold (enterprise-gated, community inert) ([#1700](https://github.com/chmonitor/chmonitor/issues/1700)) ([c948e3f](https://github.com/chmonitor/chmonitor/commit/c948e3f0e6248ea693a68449ed8de45d745c6ff0))
* **brand:** flatten chmonitor mark across landing, docs & dashboard ([#1661](https://github.com/chmonitor/chmonitor/issues/1661)) ([5277eec](https://github.com/chmonitor/chmonitor/commit/5277eec480bd4937f4f143925a74bfdbcdf0b933))
* **brand:** use chmonitor mark in host switcher ([#1662](https://github.com/chmonitor/chmonitor/issues/1662)) ([7873e44](https://github.com/chmonitor/chmonitor/commit/7873e44617716e32823f0c1eceb2c6dfa9204798))
* **ch-capabilities:** add capability-diff report formatter (Plan 10c offline) ([#1724](https://github.com/chmonitor/chmonitor/issues/1724)) ([ff6f7da](https://github.com/chmonitor/chmonitor/commit/ff6f7da2d9ddb5bf5ceb1a0dc498ffffd6c2a480))
* **ch-compat:** add capability discovery + diff harness ([#1703](https://github.com/chmonitor/chmonitor/issues/1703)) ([e7b279d](https://github.com/chmonitor/chmonitor/commit/e7b279d17ee44075230e964f22fbdb52c725e431))
* **charts:** redesign query activity heatmap as github-style year calendar ([5f9f137](https://github.com/chmonitor/chmonitor/commit/5f9f137f2b247383a376483da46600eeeec43113))
* **ci:** add Claude Code GitHub Workflow ([#1664](https://github.com/chmonitor/chmonitor/issues/1664)) ([08f4ea4](https://github.com/chmonitor/chmonitor/commit/08f4ea435bb85af28e7defa3733cc6c8649c1bf8))
* **deploy:** add Railway/Render/Fly one-click templates ([#1708](https://github.com/chmonitor/chmonitor/issues/1708)) ([e61d41c](https://github.com/chmonitor/chmonitor/commit/e61d41c7c7b6b05c604e929c17c9ad16dec754c5))
* **docs:** generate ClickHouse platform support matrix ([#1702](https://github.com/chmonitor/chmonitor/issues/1702)) ([a7d1deb](https://github.com/chmonitor/chmonitor/commit/a7d1deb682e09774488f2a1893189a975861b19a))
* **docs:** redirect /docs to docs.chmonitor.dev, remove in-app reader ([#1663](https://github.com/chmonitor/chmonitor/issues/1663)) ([6eea45b](https://github.com/chmonitor/chmonitor/commit/6eea45b8676be1cef1bc13d873fad651c3de5fe3))
* **edition:** add open-core edition module (default community, fail-open) ([#1690](https://github.com/chmonitor/chmonitor/issues/1690)) ([cc78c22](https://github.com/chmonitor/chmonitor/commit/cc78c22f82b351584ff3a1eca08d09bda8e062df))
* **health:** redesign Health Summary with severity banner, filters & sparklines ([#1680](https://github.com/chmonitor/chmonitor/issues/1680)) ([24d6765](https://github.com/chmonitor/chmonitor/commit/24d6765a4a81d16de886a333efee2bf16c8a6ec5))
* **helm:** publish chart to OCI and GitHub Pages on release ([8636352](https://github.com/chmonitor/chmonitor/commit/8636352952ac2548b74edc8c89e6fa6099c74c49))
* **helm:** serve chart repo via Cloudflare Pages at charts.chmonitor.dev ([#1747](https://github.com/chmonitor/chmonitor/issues/1747)) ([a5c5d1e](https://github.com/chmonitor/chmonitor/commit/a5c5d1e38999124f7ee00d9acf84c583fafce791))
* **landing:** add chmonitor logo system + /brand page ([#1660](https://github.com/chmonitor/chmonitor/issues/1660)) ([77d15d3](https://github.com/chmonitor/chmonitor/commit/77d15d3106fd11fb49aa199b6b6bfba7c2f0c1d3))
* **menu:** surface 5 orphaned pages in navigation ([#1735](https://github.com/chmonitor/chmonitor/issues/1735)) ([762d915](https://github.com/chmonitor/chmonitor/commit/762d9155c2df1243ec3b8f71b741843f0b6b02c7))
* **overview:** add multi-disk Disk Usage breakdown card ([#1674](https://github.com/chmonitor/chmonitor/issues/1674)) ([f1fafa1](https://github.com/chmonitor/chmonitor/commit/f1fafa122c93bf92e20ef102b1f64bd961e5d33b))
* **overview:** break Query Activity Heatmap into compact per-month blocks ([#1725](https://github.com/chmonitor/chmonitor/issues/1725)) ([d491024](https://github.com/chmonitor/chmonitor/commit/d49102433e99c4811eb233fe3629bea6a0bfcee6))
* **overview:** icons on heatmap metric pills, compact KPI cards, hidden scrollbar ([#1727](https://github.com/chmonitor/chmonitor/issues/1727)) ([93eae72](https://github.com/chmonitor/chmonitor/commit/93eae72bf0a10e4d598d67b889cb370430c518c7))
* **overview:** move query activity heatmap to top, full width ([#1668](https://github.com/chmonitor/chmonitor/issues/1668)) ([d6d4876](https://github.com/chmonitor/chmonitor/commit/d6d4876c11a8dd7b8deb194944a379cae688268f))
* **overview:** redesign Query Activity Heatmap as multi-metric full-width banner ([#1681](https://github.com/chmonitor/chmonitor/issues/1681)) ([0dc0a36](https://github.com/chmonitor/chmonitor/commit/0dc0a364064376caa2e885f482826d2105d991c3))
* **overview:** restyle backup size card empty state ([#1677](https://github.com/chmonitor/chmonitor/issues/1677)) ([fea30f7](https://github.com/chmonitor/chmonitor/commit/fea30f72815998c3f82d0a6d81d8658c4f687c97))
* **overview:** restyle disk size card to match storage redesign ([#1675](https://github.com/chmonitor/chmonitor/issues/1675)) ([a30082c](https://github.com/chmonitor/chmonitor/commit/a30082c00958200e6dff2bc2188edb9700d2bda0))
* **overview:** restyle storage tab — partition health stat-triad, RankBars, grid ([#1678](https://github.com/chmonitor/chmonitor/issues/1678)) ([b48dfb6](https://github.com/chmonitor/chmonitor/commit/b48dfb68c13c519396d3e8f2de423db5b914bd8d))
* **query-config:** add clickhouseSettings to declarative schema; migrate tables-overview + stack-traces ([#1717](https://github.com/chmonitor/chmonitor/issues/1717)) ([c940031](https://github.com/chmonitor/chmonitor/commit/c940031d4c1436a93ee6657236b879b926c4a6a7))
* **query-config:** add declarative config loader behind CHM_CONFIG_SOURCE (default ts) ([#1689](https://github.com/chmonitor/chmonitor/issues/1689)) ([43c1d31](https://github.com/chmonitor/chmonitor/commit/43c1d31377d6f80663d2a0c6adae1b190a569a75))
* **query-config:** add declarative config schema + validator ([#1685](https://github.com/chmonitor/chmonitor/issues/1685)) ([91f3837](https://github.com/chmonitor/chmonitor/commit/91f3837aeb5ffc016af639e8772ee1069a293758))
* **query-config:** declarative docs as plain string + migrate query-cache/merge-performance ([#1718](https://github.com/chmonitor/chmonitor/issues/1718)) ([c875dc7](https://github.com/chmonitor/chmonitor/commit/c875dc7b01527a139cab9d52908361541136edfe))
* **query-config:** declarative expandable spec, migrate settings/users ([#1728](https://github.com/chmonitor/chmonitor/issues/1728)) ([d119b03](https://github.com/chmonitor/chmonitor/commit/d119b036aab479b73860fa565ad195bd8bfc627e))
* **query-config:** declarative permission field + migrate query-detail/mergetree-settings/metrics ([#1721](https://github.com/chmonitor/chmonitor/issues/1721)) ([640ea18](https://github.com/chmonitor/chmonitor/commit/640ea18748f2b171372a23c598b33c62c4a6e786))
* **query-config:** declarative rowStyle (compiles to rowClassName) + migrate kafka-consumers ([#1719](https://github.com/chmonitor/chmonitor/issues/1719)) ([e3d82e5](https://github.com/chmonitor/chmonitor/commit/e3d82e5e67f2a8ececbddd4e1aa51689df7034d2))
* **query-config:** migrate explorer/ domain to declarative catalog (behind flag) ([#1693](https://github.com/chmonitor/chmonitor/issues/1693)) ([63595e5](https://github.com/chmonitor/chmonitor/commit/63595e5598dca73b1b1fb73a6d5be827820c31cf))
* **query-config:** migrate keeper/ domain to declarative catalog (behind flag) ([#1694](https://github.com/chmonitor/chmonitor/issues/1694)) ([2e555d0](https://github.com/chmonitor/chmonitor/commit/2e555d02db6c65e077373bb250ad52813d4c8a4e))
* **query-config:** migrate logs/security/anomaly/merges domains to declarative (behind flag) ([#1697](https://github.com/chmonitor/chmonitor/issues/1697)) ([dbe6de1](https://github.com/chmonitor/chmonitor/commit/dbe6de146e46fa71da726d500289c1541cd6629a))
* **query-config:** migrate more/ domain to declarative catalog (behind flag) ([#1695](https://github.com/chmonitor/chmonitor/issues/1695)) ([3d86388](https://github.com/chmonitor/chmonitor/commit/3d8638887f6caccc3ff05b03ab15371f63bcd8c4))
* **query-config:** migrate part-info/projections/user-processes to declarative catalog ([#1716](https://github.com/chmonitor/chmonitor/issues/1716)) ([a6c133e](https://github.com/chmonitor/chmonitor/commit/a6c133ebb1568ba44580466f33b8b1b5a2cf47a0))
* **query-config:** migrate part-log + mutations to declarative rowStyle ([#1720](https://github.com/chmonitor/chmonitor/issues/1720)) ([26dd40c](https://github.com/chmonitor/chmonitor/commit/26dd40caa26b42a8b7e25ce4d001229502da4839))
* **query-config:** migrate queries/ domain to declarative (behind flag) ([#1696](https://github.com/chmonitor/chmonitor/issues/1696)) ([2996fca](https://github.com/chmonitor/chmonitor/commit/2996fcada4b4f92b7b43c6db36d0521267996baf))
* **query-config:** migrate system/ domain to declarative catalog (behind flag) ([#1691](https://github.com/chmonitor/chmonitor/issues/1691)) ([4507be8](https://github.com/chmonitor/chmonitor/commit/4507be83e825197810cdff1bdcffea5cb613c1f1))
* **query-config:** migrate tables/ domain to declarative catalog (behind flag) ([#1692](https://github.com/chmonitor/chmonitor/issues/1692)) ([ba5ea86](https://github.com/chmonitor/chmonitor/commit/ba5ea86fc5d61aace081559fc8bd44b4e25f6076))
* **query-config:** resolve declarative catalog in registry behind CHM_CONFIG_SOURCE (default ts) ([#1699](https://github.com/chmonitor/chmonitor/issues/1699)) ([9a545ae](https://github.com/chmonitor/chmonitor/commit/9a545ae8bfef58ab13b2642006f97e7f8ef51c95))
* **rbac:** add RBAC scaffold (community all-access, fail-open) ([#1698](https://github.com/chmonitor/chmonitor/issues/1698)) ([1d54595](https://github.com/chmonitor/chmonitor/commit/1d545951c9da47407f022656e1732fb1e7f6e4cb))
* **telemetry:** add opt-in daily instance ping (dark by default) ([#1688](https://github.com/chmonitor/chmonitor/issues/1688)) ([964f6b3](https://github.com/chmonitor/chmonitor/commit/964f6b39498e0317d63f27253844bf73d7a8d8f5))
* **telemetry:** add opt-in telemetry core (off by default) ([#1683](https://github.com/chmonitor/chmonitor/issues/1683)) ([87b6de0](https://github.com/chmonitor/chmonitor/commit/87b6de0b0f372608ff12e7ca050adc66aa3c40cc))
* **telemetry:** capture deploy target + ClickHouse version/flavor dimensions ([#1686](https://github.com/chmonitor/chmonitor/issues/1686)) ([6ac19ce](https://github.com/chmonitor/chmonitor/commit/6ac19cec828ae0214bd3f33f8bc6f59efbdb5a86))
* **telemetry:** wire activation events + define activation metric ([#1684](https://github.com/chmonitor/chmonitor/issues/1684)) ([9a3137e](https://github.com/chmonitor/chmonitor/commit/9a3137e1cc318db9d3eaf8b52202fd30139285af))


### 🐛 Bug Fixes

* **agent:** separate reasoning & tool blocks, local grouping, auto-collapse ([#1657](https://github.com/chmonitor/chmonitor/issues/1657)) ([e20b996](https://github.com/chmonitor/chmonitor/commit/e20b99648eaa023d3b867a162adb39b6b898fca2))
* **charts:** degrade optional chart with missing table to empty 200 ([#1733](https://github.com/chmonitor/chmonitor/issues/1733)) ([ef5161c](https://github.com/chmonitor/chmonitor/commit/ef5161c31b9910c9e64c0f7743c4675403d3c7f8))
* **charts:** mount charts eagerly to stop scroll-triggered skeleton flashing ([dd398dc](https://github.com/chmonitor/chmonitor/commit/dd398dc4f1cec13a72b2b5b5ca386cb14846eab9))
* **charts:** stop disks-usage query OOM by pre-filtering metrics ([#1736](https://github.com/chmonitor/chmonitor/issues/1736)) ([8c2e920](https://github.com/chmonitor/chmonitor/commit/8c2e9201047f9ee6bc2761bbdceb50791c8a5c14))
* **ci:** publish chmonitor multi-arch manifest on push to main ([#1751](https://github.com/chmonitor/chmonitor/issues/1751)) ([36ffe49](https://github.com/chmonitor/chmonitor/commit/36ffe499cf1156cfbaa4f33d5df40517af098bea))
* **conversation-store:** widen AgentState list scan to keep older history ([#1737](https://github.com/chmonitor/chmonitor/issues/1737)) ([69ec855](https://github.com/chmonitor/chmonitor/commit/69ec855f06ae131836ee473a179678a757aa5b00))
* **dashboard:** responsive audit — min-w-0 on about FeatureCard ([#1666](https://github.com/chmonitor/chmonitor/issues/1666)) ([65fc2e6](https://github.com/chmonitor/chmonitor/commit/65fc2e66d851ab4e34ad8d71256281d63b44c69c))
* **data-table:** contain horizontal scroll within table on mobile ([#1670](https://github.com/chmonitor/chmonitor/issues/1670)) ([e58ca6e](https://github.com/chmonitor/chmonitor/commit/e58ca6e6759036c705b8f0786234472f848d6324))
* **healthz:** add /healthz route and fix k8s probe crash loop ([e3886b6](https://github.com/chmonitor/chmonitor/commit/e3886b63b44ec09206ed8464c6d0493f51335073))
* **healthz:** add /heathz typo alias sharing the same handler ([47cbed4](https://github.com/chmonitor/chmonitor/commit/47cbed460e809433c163349fa116756aa75e92ea))
* **healthz:** bound /api/healthz ping + parameterize chart probes + dual-runtime guard ([#1749](https://github.com/chmonitor/chmonitor/issues/1749)) ([67b49c8](https://github.com/chmonitor/chmonitor/commit/67b49c898d2f394cc0cbc06d82deea08dd7a2624))
* **helm:** bootstrap gh-pages branch on first chart release ([#1745](https://github.com/chmonitor/chmonitor/issues/1745)) ([b676241](https://github.com/chmonitor/chmonitor/commit/b676241453d57ad9304539b4376a3d3c96599803))
* **helm:** drop dead Pages-enable step that 403s every run ([#1746](https://github.com/chmonitor/chmonitor/issues/1746)) ([c4ff1d6](https://github.com/chmonitor/chmonitor/commit/c4ff1d6bb6b87802441fc3a80f85a0c0a309c796))
* **helm:** skip existing releases so chart-releaser is idempotent ([#1748](https://github.com/chmonitor/chmonitor/issues/1748)) ([b05072c](https://github.com/chmonitor/chmonitor/commit/b05072c3f5899f27549720e2553f9a7480ad3fa7))
* **insights:** add auto-rows to charts grid to prevent blank space ([#1671](https://github.com/chmonitor/chmonitor/issues/1671)) ([047648a](https://github.com/chmonitor/chmonitor/commit/047648a603a373094e8bd2a681b01a2943b38a94))
* **insights:** align card title padding between skeleton and loaded states ([#1667](https://github.com/chmonitor/chmonitor/issues/1667)) ([35c8a3c](https://github.com/chmonitor/chmonitor/commit/35c8a3cf01d69c457c83f25cb941a4acbc51679f))
* **insights:** give charts-section grid definite row height ([7e70f1d](https://github.com/chmonitor/chmonitor/commit/7e70f1dc4123724fba37a00b9b471fdb6c4b1834))
* **landing:** correct stale OpenNext deploy copy on the marketing page ([#1714](https://github.com/chmonitor/chmonitor/issues/1714)) ([5ba0eb9](https://github.com/chmonitor/chmonitor/commit/5ba0eb93b14063fb42b05a8db07bf5f16ac16206))
* **overview:** remove stray tab strip scrollbar ([#1665](https://github.com/chmonitor/chmonitor/issues/1665)) ([b4e8d7c](https://github.com/chmonitor/chmonitor/commit/b4e8d7cf673b587f0d47375d77566d319dce19e8))
* **shell:** resolve app-shell Lighthouse a11y failures (aria, label, skip-link) ([#1734](https://github.com/chmonitor/chmonitor/issues/1734)) ([200cdc7](https://github.com/chmonitor/chmonitor/commit/200cdc74f127d19b987e1fa8017a91fa602cd7db))
* **ui:** explorer tree a11y — name toggle buttons, fix list nesting ([#1740](https://github.com/chmonitor/chmonitor/issues/1740)) ([f09751d](https://github.com/chmonitor/chmonitor/commit/f09751d47ca4cb4ab8db878b185fccab5c75d7b2))
* **ui:** give data-table Select triggers accessible names ([#1741](https://github.com/chmonitor/chmonitor/issues/1741)) ([405e9bf](https://github.com/chmonitor/chmonitor/commit/405e9bf67b522ec090e8721f666b0ba376653470))
* **ui:** give Progress bars accessible names (aria-progressbar-name) ([#1743](https://github.com/chmonitor/chmonitor/issues/1743)) ([bfe4e1e](https://github.com/chmonitor/chmonitor/commit/bfe4e1e50c09e923a933a74be7f178442f448901))
* **ui:** host switcher accessible name matches visible label (WCAG 2.5.3) ([#1742](https://github.com/chmonitor/chmonitor/issues/1742)) ([ea9ae2f](https://github.com/chmonitor/chmonitor/commit/ea9ae2f6785806acdac24bd9c9cf50d299ec8827))
* **ui:** name the icon-only query-row action links (a11y link-name) ([#1739](https://github.com/chmonitor/chmonitor/issues/1739)) ([786f2e0](https://github.com/chmonitor/chmonitor/commit/786f2e0f87c05736fbbc41831e06a519f226b934))
* **ui:** raise contrast of data-table "N records" count (WCAG AA) ([#1744](https://github.com/chmonitor/chmonitor/issues/1744)) ([492ca08](https://github.com/chmonitor/chmonitor/commit/492ca08454a07ebc70959ad1bf914cc4a855f0aa))
* **ui:** raise contrast on muted labels and the "New" badge (WCAG AA) ([#1738](https://github.com/chmonitor/chmonitor/issues/1738)) ([8f64428](https://github.com/chmonitor/chmonitor/commit/8f64428ae82c02e72cb88843806b17462fd7893f))


### ⚡ Performance

* **health:** batch health checks into one request + show cached values instantly ([#1669](https://github.com/chmonitor/chmonitor/issues/1669)) ([9be95d8](https://github.com/chmonitor/chmonitor/commit/9be95d8fa8dd915ba2e01bbe30ce20358fac325c))


### ♻️ Refactoring

* **agent:** trim tools to lean primitives (63 to ~18) ([#1656](https://github.com/chmonitor/chmonitor/issues/1656)) ([6879bf1](https://github.com/chmonitor/chmonitor/commit/6879bf145063356446c55921b6788bf9d860ab27))

## [0.2.9](https://github.com/chmonitor/chmonitor/compare/v0.2.8...v0.2.9) (2026-06-14)


### 🐛 Bug Fixes

* **ci:** align release docker cache scope + diagnosable container health checks ([#1610](https://github.com/chmonitor/chmonitor/issues/1610)) ([ae78ad9](https://github.com/chmonitor/chmonitor/commit/ae78ad918667dda2f51a2a8347f2402c039c3798))
* **ci:** pass -R to gh workflow run in release-please ([#1608](https://github.com/chmonitor/chmonitor/issues/1608)) ([da18863](https://github.com/chmonitor/chmonitor/commit/da18863b3132467cbd69fb8ab8450c5478ffb258))

## [0.2.8](https://github.com/chmonitor/chmonitor/compare/v0.2.7...v0.2.8) (2026-06-13)


### ✨ Features

* **release:** tiered LLM notes (Copilot→Models→AnyRouter), recap stats, docker pin ([#1582](https://github.com/chmonitor/chmonitor/issues/1582)) ([3009f99](https://github.com/chmonitor/chmonitor/commit/3009f994a9c73f3a018ddae6f148a7a8bce9103b))


### 🐛 Bug Fixes

* add Running Queries and Clusters as top-level sidebar items ([#1569](https://github.com/chmonitor/chmonitor/issues/1569)) ([74fc5eb](https://github.com/chmonitor/chmonitor/commit/74fc5eb6f2dae1a7bfe931cac07d0d57470c7bde))
* **api:** enforce auth on clean/init/pageview endpoints and sanitize error responses ([#1602](https://github.com/chmonitor/chmonitor/issues/1602)) ([9b9d239](https://github.com/chmonitor/chmonitor/commit/9b9d2398bba240573de50977a83be313e2ba0f99))
* **clickhouse-client:** harden http status code regex in clickhouse-fetch ([#1578](https://github.com/chmonitor/chmonitor/issues/1578)) ([0d27e33](https://github.com/chmonitor/chmonitor/commit/0d27e33811e223c4d5a3e569e3dd1a95f8218530))
* **clickhouse-client:** redact inline credentials from host config debug logs ([#1581](https://github.com/chmonitor/chmonitor/issues/1581)) ([6d0609b](https://github.com/chmonitor/chmonitor/commit/6d0609b5a3cbf442730ed2cd2880200810e3ee78))
* **dashboard-tsr:** bridge CLICKHOUSE_DATABASE and EVENTS_TABLE_NAME on workers ([#1576](https://github.com/chmonitor/chmonitor/issues/1576)) ([8096672](https://github.com/chmonitor/chmonitor/commit/80966727cf779cd2731b375261d7eb0e3e85adef))
* **dashboard-tsr:** fix a11y violations in health, dashboard, and menu ([#1588](https://github.com/chmonitor/chmonitor/issues/1588)) ([5340ce8](https://github.com/chmonitor/chmonitor/commit/5340ce8b477510c51c28737b1c5123dd73dc70e1))
* **dashboard-tsr:** listen for swr:revalidate event to refresh TanStack Query cache ([#1579](https://github.com/chmonitor/chmonitor/issues/1579)) ([7927f18](https://github.com/chmonitor/chmonitor/commit/7927f18fd6dd831861bb2757c477ff06fb0084c6))
* **dashboard-tsr:** skip hash-anchor URLs in prerender crawl to unblock Docker build ([#1583](https://github.com/chmonitor/chmonitor/issues/1583)) ([f001263](https://github.com/chmonitor/chmonitor/commit/f001263953dbb4c459b4b84de6b2bec1d6273494))
* **dashboard-tsr:** type menu-counts test to unblock type-check:test ([#1605](https://github.com/chmonitor/chmonitor/issues/1605)) ([850162e](https://github.com/chmonitor/chmonitor/commit/850162e2fe6d56f62731c7adef787ea2bfb39449))
* **e2e:** expand collapsible menu sections before checking sidebar links ([#1568](https://github.com/chmonitor/chmonitor/issues/1568)) ([cc6cdbd](https://github.com/chmonitor/chmonitor/commit/cc6cdbd33ea75a7abfedde6659e2a3a5ea23f340))
* **logger:** safely guard process.env access for browser and serverless runtimes ([#1589](https://github.com/chmonitor/chmonitor/issues/1589)) ([36f3b1d](https://github.com/chmonitor/chmonitor/commit/36f3b1d357e138fecb7b342636f7828eeded8da5))
* **rust/ch-json:** prevent normalization of numeric strings with leading zeros ([#1590](https://github.com/chmonitor/chmonitor/issues/1590)) ([eb9a091](https://github.com/chmonitor/chmonitor/commit/eb9a091d9ba39dc3204083458caaee84af94a88e))
* **validate-docker:** bundle @clickhouse/client-common + follow root redirect ([#1604](https://github.com/chmonitor/chmonitor/issues/1604)) ([6d280d9](https://github.com/chmonitor/chmonitor/commit/6d280d9d74cc0d56d5779b754c502e6b113965ef))


### ⚡ Performance

* **dashboard-tsr:** optimize menu counts endpoint to use single batched query ([#1591](https://github.com/chmonitor/chmonitor/issues/1591)) ([dff6ed4](https://github.com/chmonitor/chmonitor/commit/dff6ed4b531424f969bff5181ad7aa68f2a7715a))
* **dashboard-tsr:** unmount collapsed chart rows to stop background polling ([#1580](https://github.com/chmonitor/chmonitor/issues/1580)) ([1400632](https://github.com/chmonitor/chmonitor/commit/14006320758aef09b3485b5d99d4d9dabbda2e3b))


## [0.2.7](https://github.com/chmonitor/chmonitor/compare/v0.2.6...v0.2.7) (2026-06-13)


### ✨ Features

* add perf-compare script for Win Metrics ([#1392](https://github.com/chmonitor/chmonitor/issues/1392)) ([#1514](https://github.com/chmonitor/chmonitor/issues/1514)) ([faa6972](https://github.com/chmonitor/chmonitor/commit/faa697231f10a44d280ea8188046855a597e9f89))
* **agent:** add conversation storage adapters ([#1517](https://github.com/chmonitor/chmonitor/issues/1517)) ([34ac9d4](https://github.com/chmonitor/chmonitor/commit/34ac9d4b847124c19d31ccae9eea90a56ec469f4))
* **auth:** activate CHM_CLERK_PUBLIC_READ on dash + dash-tsr ([#1536](https://github.com/chmonitor/chmonitor/issues/1536)) ([e9b7e45](https://github.com/chmonitor/chmonitor/commit/e9b7e45d46cce5ce796e23f71d2e9f3d3e4befcd))
* **auth:** read/write permission model + CHM_CLERK_PUBLIC_READ ([#1535](https://github.com/chmonitor/chmonitor/issues/1535)) ([1112238](https://github.com/chmonitor/chmonitor/commit/1112238714d3d3d24ec01757e089c10c3752e477))
* **dashboard-tsr:** BI-style SQL Console + fix explorer tab-switch freeze ([#1531](https://github.com/chmonitor/chmonitor/issues/1531)) ([b42ebb9](https://github.com/chmonitor/chmonitor/commit/b42ebb9be1af587008e531436c941eae9a4e026e))
* **dashboard-tsr:** pluggable auth providers (none|clerk|proxy) + CF Access/proxy + auth docs + v0.3 changelog ([#1392](https://github.com/chmonitor/chmonitor/issues/1392)) ([#1440](https://github.com/chmonitor/chmonitor/issues/1440)) ([4c2a50c](https://github.com/chmonitor/chmonitor/commit/4c2a50c3b6ed892dce862338b753a5eab3e68772))
* **docs:** astro-design-system theme + per-release versioning ([#1529](https://github.com/chmonitor/chmonitor/issues/1529)) ([2552de4](https://github.com/chmonitor/chmonitor/commit/2552de4365481cabd796526ed1e8d1d42b7ca78a))


### 🐛 Bug Fixes

* add missing WASM artifact upload step in CI workflow ([#1553](https://github.com/chmonitor/chmonitor/issues/1553)) ([13fcd92](https://github.com/chmonitor/chmonitor/commit/13fcd928eb426b1bf520317d5a685e01db03f809))
* **agent:** send AnyRouter category in X-AnyRouter-Categories, not the source header ([#1516](https://github.com/chmonitor/chmonitor/issues/1516)) ([20cb0a3](https://github.com/chmonitor/chmonitor/commit/20cb0a39a5d2493ddca163b15e7a5612af7561ea))
* change regex to /\bunion\s+(all\s+)?select\b/i. ([0f15879](https://github.com/chmonitor/chmonitor/commit/0f15879e33cba3e9743041e9d8b626a8ec48083a))
* classify unknown table errors as table_not_found ([#1546](https://github.com/chmonitor/chmonitor/issues/1546)) ([b0618af](https://github.com/chmonitor/chmonitor/commit/b0618afc55dad189b35bea0122dd1abbf9f1400a))
* **dashboard-tsr:** accept Clerk session in /api/v1 guard ([#1392](https://github.com/chmonitor/chmonitor/issues/1392)) ([#1437](https://github.com/chmonitor/chmonitor/issues/1437)) ([6b894e7](https://github.com/chmonitor/chmonitor/commit/6b894e71a02839574e5e880cb4f0ea8f1faf1bbb))
* **dashboard-tsr:** add a11y attributes to KpiCard loading skeleton ([#1473](https://github.com/chmonitor/chmonitor/issues/1473)) ([6ff8d63](https://github.com/chmonitor/chmonitor/commit/6ff8d6370a1e6ca9f20e4b66101f640d3052e009))
* **dashboard-tsr:** add a11y loading announcement to LazyChartWrapper placeholder ([#1485](https://github.com/chmonitor/chmonitor/issues/1485)) ([d4b56b9](https://github.com/chmonitor/chmonitor/commit/d4b56b997cc10a835ffe5156a3b5aaa2c93f1fa6))
* **dashboard-tsr:** add focus-visible ring to explorer tree expand button ([#1458](https://github.com/chmonitor/chmonitor/issues/1458)) ([88bfda7](https://github.com/chmonitor/chmonitor/commit/88bfda75a2ff7416ddea1c4a44d7e6a297def59d))
* **dashboard-tsr:** add keyboard a11y to ChartEmpty clickable card ([#1478](https://github.com/chmonitor/chmonitor/issues/1478)) ([1789061](https://github.com/chmonitor/chmonitor/commit/17890619984ba0f91cf18d4c337e0d6c701f3fe4))
* **dashboard-tsr:** add keyboard a11y to explorer database cards ([#1481](https://github.com/chmonitor/chmonitor/issues/1481)) ([0c91dc2](https://github.com/chmonitor/chmonitor/commit/0c91dc2b8ef23e0155264f03649cbf7488e94424))
* **dashboard-tsr:** add security headers to static pages via _headers ([#1491](https://github.com/chmonitor/chmonitor/issues/1491)) ([bc516dc](https://github.com/chmonitor/chmonitor/commit/bc516dc876f34bf00678e1b3e52a16ee6841024f))
* **dashboard-tsr:** add security response headers ([#1487](https://github.com/chmonitor/chmonitor/issues/1487)) ([0035c84](https://github.com/chmonitor/chmonitor/commit/0035c8451491c7390264d04d076515edb65718c2))
* **dashboard-tsr:** add SheetTitle to ExplorerSidebar for screen-reader a11y ([#1457](https://github.com/chmonitor/chmonitor/issues/1457)) ([bc9f76d](https://github.com/chmonitor/chmonitor/commit/bc9f76d08cf74056788d162f43ef942a95d4fe40))
* **dashboard-tsr:** add SQL validation to browser-connections proxy endpoint ([#1471](https://github.com/chmonitor/chmonitor/issues/1471)) ([cd9b309](https://github.com/chmonitor/chmonitor/commit/cd9b309260aab9c3611ca9452ae83737101671dc))
* **dashboard-tsr:** add SQL validation to POST /api/v1/data with queryConfigName ([#1483](https://github.com/chmonitor/chmonitor/issues/1483)) ([f54fa04](https://github.com/chmonitor/chmonitor/commit/f54fa0418e5fcb66ba8773e04676d45405747354))
* **dashboard-tsr:** add underline variant to TabsSkeleton to prevent CLS on overview load ([#1460](https://github.com/chmonitor/chmonitor/issues/1460)) ([7d17fe3](https://github.com/chmonitor/chmonitor/commit/7d17fe38a846d0fd98b9aed510622fc85734d51c))
* **dashboard-tsr:** auth=none opens everything; frontend renders, backend enforces ([#1533](https://github.com/chmonitor/chmonitor/issues/1533)) ([497d474](https://github.com/chmonitor/chmonitor/commit/497d4745403f3bed64de5f9259021c854a425e43))
* **dashboard-tsr:** auto-reload on stale dynamic-import after deploy ([#1538](https://github.com/chmonitor/chmonitor/issues/1538)) ([2ee1f31](https://github.com/chmonitor/chmonitor/commit/2ee1f3146fd00ccc780ad7808fe25d6686b3c89f))
* **dashboard-tsr:** collapse root redirect to one edge hop + unblock e2e CI ([#1392](https://github.com/chmonitor/chmonitor/issues/1392)) ([763184e](https://github.com/chmonitor/chmonitor/commit/763184e3923efca1bffcf570abefd9104ca970f7))
* **dashboard-tsr:** collapse root redirect to single edge hop + unblock e2e CI ([#1392](https://github.com/chmonitor/chmonitor/issues/1392)) ([2674450](https://github.com/chmonitor/chmonitor/commit/2674450db5ad99ade9342908b73a7604bb02d36f))
* **dashboard-tsr:** convention fixes, stable keys, ai-agent docs sync, regression tests ([#1555](https://github.com/chmonitor/chmonitor/issues/1555)) ([9c5944d](https://github.com/chmonitor/chmonitor/commit/9c5944d30d58c4bead7b1772229d4f5845c6bbff))
* **dashboard-tsr:** correct explorer page height to account for shell padding ([#1479](https://github.com/chmonitor/chmonitor/issues/1479)) ([2fd5802](https://github.com/chmonitor/chmonitor/commit/2fd5802ee343b37ed44077c88a2f4f0a4fba7cb7))
* **dashboard-tsr:** deploy CHM_CLERK_PUBLIC_READ var (CI patch script) ([#1537](https://github.com/chmonitor/chmonitor/issues/1537)) ([90d1378](https://github.com/chmonitor/chmonitor/commit/90d13786d1b5a36995f31bf66625b3dc525a312d))
* **dashboard-tsr:** deterministic cache-bust in clerk-client test ([#1503](https://github.com/chmonitor/chmonitor/issues/1503)) ([121184f](https://github.com/chmonitor/chmonitor/commit/121184fc36005ff501184fff0100c79d44d11a31))
* **dashboard-tsr:** drop hardcoded clerk key default, sync env docs ([#1561](https://github.com/chmonitor/chmonitor/issues/1561)) ([3bb9df9](https://github.com/chmonitor/chmonitor/commit/3bb9df9148954f4cd2c3bc92efd412f6b5ad44cd))
* **dashboard-tsr:** enforce chart feature perms + port deprecated chart variants ([#1392](https://github.com/chmonitor/chmonitor/issues/1392)) ([#1445](https://github.com/chmonitor/chmonitor/issues/1445)) ([07dc70c](https://github.com/chmonitor/chmonitor/commit/07dc70c44cf963f3f4a1bc54ca5c520a90f0d2ab))
* **dashboard-tsr:** enforce ClickHouse readonly mode in /api/v1/data ([#1476](https://github.com/chmonitor/chmonitor/issues/1476)) ([54f3af1](https://github.com/chmonitor/chmonitor/commit/54f3af1cad64de6fc7ae9ebce28c9e5cb556b261))
* **dashboard-tsr:** keep agent menu visible when signed in ([#1453](https://github.com/chmonitor/chmonitor/issues/1453)) ([5853abc](https://github.com/chmonitor/chmonitor/commit/5853abca2a276b2c23fb3a7eb8e00a72f08b454a))
* **dashboard-tsr:** lint cleanup, flaky test, and query-config SQL fixes ([#1554](https://github.com/chmonitor/chmonitor/issues/1554)) ([5ae1c49](https://github.com/chmonitor/chmonitor/commit/5ae1c49656cef72b7cac0c54cd5cdb8f32fe3675))
* **dashboard-tsr:** make SSR stub constructable so prerender stops throwing ([#1499](https://github.com/chmonitor/chmonitor/issues/1499)) ([a220610](https://github.com/chmonitor/chmonitor/commit/a2206105cd3092dce29a0613f50e887c4e332dd6))
* **dashboard-tsr:** match overview fallback skeleton to KpiCard layout ([#1480](https://github.com/chmonitor/chmonitor/issues/1480)) ([60af83d](https://github.com/chmonitor/chmonitor/commit/60af83d87d7dad77a9675ee78ca2a197dd738430))
* **dashboard-tsr:** populate client chart-component registry (71 charts) ([#1392](https://github.com/chmonitor/chmonitor/issues/1392)) ([#1443](https://github.com/chmonitor/chmonitor/issues/1443)) ([7fcf623](https://github.com/chmonitor/chmonitor/commit/7fcf623ec7834c57d1fe430baa6820a994c16cfb))
* **dashboard-tsr:** query detail button + collapse charts instead of hiding ([#1497](https://github.com/chmonitor/chmonitor/issues/1497)) ([15a43d5](https://github.com/chmonitor/chmonitor/commit/15a43d56219e2205326e7e732ec680e851dbd7ef))
* **dashboard-tsr:** re-export shape-matched TableSkeleton to prevent CLS ([#1474](https://github.com/chmonitor/chmonitor/issues/1474)) ([80a163b](https://github.com/chmonitor/chmonitor/commit/80a163bdc07eb7f60433d5f5cb96ff29e3e8ba26))
* **dashboard-tsr:** register all chart modules so charts resolve ([#1392](https://github.com/chmonitor/chmonitor/issues/1392)) ([#1441](https://github.com/chmonitor/chmonitor/issues/1441)) ([c42ed90](https://github.com/chmonitor/chmonitor/commit/c42ed90385456f08ecb141deb2ba62ffa7a15a1f))
* **dashboard-tsr:** register clerkMiddleware + missing explorer configs ([#1496](https://github.com/chmonitor/chmonitor/issues/1496)) ([6bf699e](https://github.com/chmonitor/chmonitor/commit/6bf699e056004bfb64b37e7291ad4645e615433e))
* **dashboard-tsr:** remove aria-hidden that suppresses skeleton loading announcements ([#1482](https://github.com/chmonitor/chmonitor/issues/1482)) ([a1d2af8](https://github.com/chmonitor/chmonitor/commit/a1d2af8bfc16c6056e487a9d24c6aab71e6515b8))
* **dashboard-tsr:** replace require() Clerk gating with ESM imports ([#1532](https://github.com/chmonitor/chmonitor/issues/1532)) ([764f8fb](https://github.com/chmonitor/chmonitor/commit/764f8fb2211b04e585392918e62f718b4b97ce5b))
* **dashboard-tsr:** replace running-queries Suspense fallback with full-page skeleton ([#1467](https://github.com/chmonitor/chmonitor/issues/1467)) ([f0c3a30](https://github.com/chmonitor/chmonitor/commit/f0c3a3000e3b9266d8b31f52fd3c4317985e66ca))
* **dashboard-tsr:** restore focus-visible ring on overview tab triggers ([#1461](https://github.com/chmonitor/chmonitor/issues/1461)) ([5a0639c](https://github.com/chmonitor/chmonitor/commit/5a0639cd643e0c2944327e85eb917cc51f831d66))
* **dashboard-tsr:** shrink OverviewPageFallback status strip skeleton h-10→h-5 ([#1456](https://github.com/chmonitor/chmonitor/issues/1456)) ([4781009](https://github.com/chmonitor/chmonitor/commit/47810096794299ca5abfef54904ab5592103525b))
* **dashboard-tsr:** skip prerender for e2e build so the gate actually runs ([#1392](https://github.com/chmonitor/chmonitor/issues/1392)) ([cfa550c](https://github.com/chmonitor/chmonitor/commit/cfa550cd86eeffc70ca1e80a250701ce3eef8dbf))
* **dashboard-tsr:** stabilize table/chart renders (memoize context + columns, keepPreviousData) ([#1543](https://github.com/chmonitor/chmonitor/issues/1543)) ([c90b03c](https://github.com/chmonitor/chmonitor/commit/c90b03c34f0aaf0b9904e8e67cc204f6d782799e))
* **dashboard-tsr:** stop full-page skeleton flash on overview tab switch ([#1454](https://github.com/chmonitor/chmonitor/issues/1454)) ([02d5292](https://github.com/chmonitor/chmonitor/commit/02d5292c53d6ebb8d12c69a0df935066f01458e7))
* **dashboard-tsr:** surface D1 persist failures + bound repoCache + guard conversation routes ([#1511](https://github.com/chmonitor/chmonitor/issues/1511)) ([305341b](https://github.com/chmonitor/chmonitor/commit/305341b72eadc9b4d8f63f106ed6741ce9c60176))
* **dashboard-tsr:** unblock main — chainable SSR stub + readonly string type ([#1488](https://github.com/chmonitor/chmonitor/issues/1488)) ([4b84603](https://github.com/chmonitor/chmonitor/commit/4b8460306c2d9362d33c069ccc876ef34dcc4bbc))
* **dashboard-tsr:** unmount collapsed query charts ([#1498](https://github.com/chmonitor/chmonitor/issues/1498)) ([9584c68](https://github.com/chmonitor/chmonitor/commit/9584c6846e0d04e1db11ecd8644f2966a1b6f580))
* **dashboard-tsr:** update readonly structural test for string value ([#1490](https://github.com/chmonitor/chmonitor/issues/1490)) ([941d4e9](https://github.com/chmonitor/chmonitor/commit/941d4e9004fa3d6ccd34792433db8db5ae159b42))
* **dashboard-tsr:** use 100dvh in explorer to match agents page ([#1463](https://github.com/chmonitor/chmonitor/issues/1463)) ([9527ef1](https://github.com/chmonitor/chmonitor/commit/9527ef1097ae7747563baca1680ed786127ab28b))
* **dashboard-tsr:** use grid skeleton for dashboard page loading state ([#1468](https://github.com/chmonitor/chmonitor/issues/1468)) ([af05aa8](https://github.com/chmonitor/chmonitor/commit/af05aa837708b4d5a8de3a17558702e684a63947))
* **dashboard-tsr:** use h-96 instead of h-screen for table redirect skeleton ([#1486](https://github.com/chmonitor/chmonitor/issues/1486)) ([c767498](https://github.com/chmonitor/chmonitor/commit/c76749879d9b39a2315a46456d2e4aa043bdd69a))
* **dashboard-tsr:** use port 8443 for Tailscale funnel ([#1539](https://github.com/chmonitor/chmonitor/issues/1539)) ([49a9250](https://github.com/chmonitor/chmonitor/commit/49a9250ba51c36dfa4e9611bbc2b88733f2f9d9b))
* **dashboard-tsr:** use shared ChartSkeleton/TableSkeleton in page skeletons ([#1470](https://github.com/chmonitor/chmonitor/issues/1470)) ([bf592c4](https://github.com/chmonitor/chmonitor/commit/bf592c456eb6d65f70e6b6d530592aacadd0f9d3))
* **dashboard-tsr:** use Skeleton shimmer in KpiCard loading state ([#1459](https://github.com/chmonitor/chmonitor/issues/1459)) ([f44a9df](https://github.com/chmonitor/chmonitor/commit/f44a9df4bd58d1df88d9d726abc1e4e7e1b10904))
* **dashboard-tsr:** wire table filterSchema + restore actions feature-auth ([#1392](https://github.com/chmonitor/chmonitor/issues/1392)) ([#1444](https://github.com/chmonitor/chmonitor/issues/1444)) ([8d3ca79](https://github.com/chmonitor/chmonitor/commit/8d3ca79cc11f29ff9a74e0f0bc7a2568c247dee5))
* **dashboard:** keep view state local so toggle clicks work in Cypress ([#1557](https://github.com/chmonitor/chmonitor/issues/1557)) ([a216552](https://github.com/chmonitor/chmonitor/commit/a2165524ac528c044e3268fb06fde4319f00888a))
* **docker:** copy tsconfig.base.json into builder stage ([#1556](https://github.com/chmonitor/chmonitor/issues/1556)) ([e74c70a](https://github.com/chmonitor/chmonitor/commit/e74c70a0741bd5992f11a865b1557a6177750530))
* **e2e:** green e2e-test and e2e-test-tsr on main ([#1558](https://github.com/chmonitor/chmonitor/issues/1558)) ([bc6e451](https://github.com/chmonitor/chmonitor/commit/bc6e451a12883e53fb0fea1741c7281bf7c360e5))
* enable rust build in docker jobs after WASM build removal ([#1552](https://github.com/chmonitor/chmonitor/issues/1552)) ([6783aab](https://github.com/chmonitor/chmonitor/commit/6783aab20fec81657ce4b1d093a2e0e70014b188))
* **explorer:** resolve dependency graph hydration mismatch and infinite loop ([#1510](https://github.com/chmonitor/chmonitor/issues/1510)) ([e2d9618](https://github.com/chmonitor/chmonitor/commit/e2d9618dd1627b62b34c652075f8112f4f21f127))
* green main — prerender crawl crashes and root Dockerfile tsconfig ([#1563](https://github.com/chmonitor/chmonitor/issues/1563)) ([053fd62](https://github.com/chmonitor/chmonitor/commit/053fd62dcd91e37cdea6390b9cad7c8333f1e312))
* **release:** remove duplicated Git changes and Docker tags from release notes ([#1442](https://github.com/chmonitor/chmonitor/issues/1442)) ([4810b40](https://github.com/chmonitor/chmonitor/commit/4810b404f49621c62c7983c8fe53f2d62a93ffbc))
* resolve TSR cutover blockers (hydration, layout, zoom dialog) ([#1527](https://github.com/chmonitor/chmonitor/issues/1527)) ([fd187ce](https://github.com/chmonitor/chmonitor/commit/fd187ceb99b5cc289a8a12eb5af80f889fa118a1))
* **sql-validator:** catch UNION ALL SELECT injection bypass ([#1475](https://github.com/chmonitor/chmonitor/issues/1475)) ([0f15879](https://github.com/chmonitor/chmonitor/commit/0f15879e33cba3e9743041e9d8b626a8ec48083a))
* switch root Dockerfile and docker-compose to dashboard-tsr ([#1548](https://github.com/chmonitor/chmonitor/issues/1548)) ([03a3c44](https://github.com/chmonitor/chmonitor/commit/03a3c4461bc49e0d15d4e8b1620b65ed19b95a46))
* **verify-deploy:** degrade ClickHouse-upstream timeouts to warnings ([8b5b16f](https://github.com/chmonitor/chmonitor/commit/8b5b16f9a5523671f450324292f1da456d0f4300))


### ⚡ Performance

* **dashboard-tsr:** cache content-hashed assets immutably for lower TTFB ([#1507](https://github.com/chmonitor/chmonitor/issues/1507)) ([8c26970](https://github.com/chmonitor/chmonitor/commit/8c269709f8269749013fa4b06b1b8cd972e3b6fc))
* **dashboard-tsr:** combine SSR stubs for xyflow/streamdown/highlight.js/assistant-ui ([#1472](https://github.com/chmonitor/chmonitor/issues/1472)) ([f7dfc4c](https://github.com/chmonitor/chmonitor/commit/f7dfc4ce878ce8f6b1786b662bd71243e464ef63))
* **dashboard-tsr:** fix loading CLS drift + cut hidden-tab polling and re-renders ([#1515](https://github.com/chmonitor/chmonitor/issues/1515)) ([1818e80](https://github.com/chmonitor/chmonitor/commit/1818e803565134984026f721278ebb3e6232ffaa))
* **dashboard-tsr:** hover-prefetch, lazy-init providers, visibility-guard pollers ([#1544](https://github.com/chmonitor/chmonitor/issues/1544)) ([ac3baeb](https://github.com/chmonitor/chmonitor/commit/ac3baeb41d634540c805674a430f5156b4b57cb5))
* **dashboard-tsr:** make loading skeletons static for faster first paint ([#1506](https://github.com/chmonitor/chmonitor/issues/1506)) ([d627154](https://github.com/chmonitor/chmonitor/commit/d627154fb286e6967cc70e74724d1006036cc05f))
* **dashboard-tsr:** memoize data-table filter context and handlers ([#1524](https://github.com/chmonitor/chmonitor/issues/1524)) ([12248d1](https://github.com/chmonitor/chmonitor/commit/12248d13762a932817c0bb25b7703c7b4b762d30))
* **dashboard-tsr:** persist query cache + host list to localStorage for instant warm loads ([#1508](https://github.com/chmonitor/chmonitor/issues/1508)) ([2d31e38](https://github.com/chmonitor/chmonitor/commit/2d31e38a97f13d78ed571e79a4c5e7f4436148d6))
* **dashboard-tsr:** persist query cache to localStorage for instant repeat loads ([#1505](https://github.com/chmonitor/chmonitor/issues/1505)) ([ae5b31f](https://github.com/chmonitor/chmonitor/commit/ae5b31fe09320b2c84e7e7bc72b180182a66eae3))
* **dashboard-tsr:** set query gcTime to 30m for instant back-nav ([#1489](https://github.com/chmonitor/chmonitor/issues/1489)) ([3413444](https://github.com/chmonitor/chmonitor/commit/3413444f9b62a94178e60e4d3243f5cb4bc94c02))
* **dashboard-tsr:** stop background polling on hidden tabs and inactive chart tabs ([#1523](https://github.com/chmonitor/chmonitor/issues/1523)) ([0591e7d](https://github.com/chmonitor/chmonitor/commit/0591e7d83513191ff0fcdb58f29a06328234e879))
* **dashboard-tsr:** stub @json-render/shadcn + @json-render/react from SSR bundle ([#1477](https://github.com/chmonitor/chmonitor/issues/1477)) ([76a6cfe](https://github.com/chmonitor/chmonitor/commit/76a6cfe1c077ab8fc709b0c4660caf2e8f0ab891))
* **dashboard-tsr:** stub assistant-stream out of CF Worker bundle ([#1484](https://github.com/chmonitor/chmonitor/issues/1484)) ([2f34d4f](https://github.com/chmonitor/chmonitor/commit/2f34d4fe186b39cc646e59e29eee29247d177116))
* **dashboard-tsr:** stub recharts in SSR worker bundle (~1 MiB reduction) ([#1462](https://github.com/chmonitor/chmonitor/issues/1462)) ([e719f7e](https://github.com/chmonitor/chmonitor/commit/e719f7e791d479e1af9a7ddc042f844160a9d25f))


### ♻️ Refactoring

* **api:** cache headers, parallel queries, and shared validators in dashboard-tsr ([#1526](https://github.com/chmonitor/chmonitor/issues/1526)) ([208c645](https://github.com/chmonitor/chmonitor/commit/208c645621f4bae423c898e304c1a24d31d07b4e))
* **dashboard-tsr:** adopt activateOnEnterOrSpace in chart-empty + expandable-text ([#1495](https://github.com/chmonitor/chmonitor/issues/1495)) ([3aa6bec](https://github.com/chmonitor/chmonitor/commit/3aa6bec8854750c819736f35f4a4ae80b25e205c))
* **dashboard-tsr:** dedup components and fix false keeper-leader layout ([#1525](https://github.com/chmonitor/chmonitor/issues/1525)) ([866a874](https://github.com/chmonitor/chmonitor/commit/866a8741bdae3547e728ed4870cadf85d8090991))
* **dashboard-tsr:** docs route hygiene, dead hooks, lazy sql-formatter ([#1564](https://github.com/chmonitor/chmonitor/issues/1564)) ([7cbed3d](https://github.com/chmonitor/chmonitor/commit/7cbed3d6e10b78a1dd79a76e254b18bd1fb0e655))
* **dashboard-tsr:** extract activateOnEnterOrSpace a11y helper ([#1494](https://github.com/chmonitor/chmonitor/issues/1494)) ([9b01572](https://github.com/chmonitor/chmonitor/commit/9b015729db1c65381c4337a34f5b6bd50d1a87c6))
* **dashboard-tsr:** import zod directly instead of the zod/v3 compat shim ([#1521](https://github.com/chmonitor/chmonitor/issues/1521)) ([6e55851](https://github.com/chmonitor/chmonitor/commit/6e55851b9f599df7c32e9e54b063902a8cb379d9))
* **dashboard-tsr:** replace last swr usage with tanstack query, drop swr dep ([#1562](https://github.com/chmonitor/chmonitor/issues/1562)) ([6ccb7f5](https://github.com/chmonitor/chmonitor/commit/6ccb7f51751bd29e67267c16c9cceea50a70abce))
* **dashboard-tsr:** split + dedup large components for reuse ([#1392](https://github.com/chmonitor/chmonitor/issues/1392)) ([#1449](https://github.com/chmonitor/chmonitor/issues/1449)) ([966d96e](https://github.com/chmonitor/chmonitor/commit/966d96e7dfe50c61490c37888f97707da0a6b4bf))

## [0.2.0] - 2026-01-08

### 🏗️ Major Architecture Changes

#### Static Site + SWR Migration
- **Migrated from SSR/dynamic routes to fully static site with client-side API routes**
  - Changed routing from `/[host]/overview` to `/overview?host=0` for better CDN caching
  - All pages are now static pre-rendered and served from edge
  - Client-side data fetching with SWR for real-time data updates
  - Benefits: Faster initial page load, better CDN distribution, simpler deployment

- **Data Fetching Pattern Overhaul**
  - Centralized data fetching through `/api/v1/*` API routes
  - All client components now use SWR hooks (`useChartData`, `useTableData`)
  - `fetchData()` now requires explicit `hostId` parameter (breaking change)
  - Introduced `useHostId()` hook to extract host from query parameters
  - Enables independent data refresh on host switching without full page reload

#### Framework & Build Updates
- **Next.js 15 with React 19** and Turbopack
- **Migrated to Bun** as the primary package manager
  - Better performance and compatibility with modern JavaScript ecosystem
  - Replaced PNPM with Bun (`bun install`, `bun run dev`, etc.)
- **Biome** for code formatting and linting (replacing ESLint/Prettier)
- **Bun test runner** replacing Jest for unit tests
  - Faster test execution and better Node.js compatibility
  - Note: Jest was experiencing hanging issues - Bun provides a stable alternative

#### Cloudflare Workers Deployment
- **Full support for Cloudflare Workers deployment**
  - Uses OpenNextJS for Next.js compatibility
  - API routes run on Workers using Fetch API
  - Hybrid static + API architecture
  - Deploy with: `bun run cf:deploy`
- **Enhanced CI/CD with Docker tagging strategy**
  - Release workflows with automatic Docker image versioning
  - Cloudflare deployment summaries in CI output

### ✨ New Features

#### UI/UX Enhancements
- **User Settings Modal**: Timezone and theme management per user
- **Settings Page**: Column ordering with drag-and-drop, context-aware help
- **Dark Mode Improvements**: Fixed ClickHouse logo visibility in dark mode
- **Command Palette**: Keyboard shortcuts for navigation
- **Readonly Tables Warning**: Indicator for replica tables in cluster overview

#### Data Explorer & Analytics
- **Page Views Analytics**: 4 new charts for usage insights (browsers, devices, pages, referrers)
- **Part Info Page**: Detailed information about ClickHouse table parts
- **Improved Table Validation**: Graceful handling of optional system tables (backup_log, error_log, zookeeper)

#### Developer Tools
- **Enhanced Query EXPLAIN**: Better visualization and context
- **Query Kill Functionality**: Kill long-running queries from UI
- **Zookeeper Explorer**: Monitor cluster coordination

### 🚀 Performance & Infrastructure

#### CDN & Caching
- **Static site architecture** enables aggressive CDN caching at edge
- **Query parameters routing** improves cache hit rates
- **Cloudflare Workers deployment** pre-renders static pages at edge
- **Supports multiple ClickHouse hosts** without cache invalidation

#### Database Query Optimization
- **Version-aware queries** using chronological `sql` arrays
  - Handle ClickHouse schema changes across versions (v23.8, v24.1, etc.)
  - Graceful degradation for missing columns/tables
- **Table validation system** with 5-minute caching
  - Prevents errors on optional tables
  - User-friendly error messages

#### Chart & Visualization
- **30+ metric charts** across all pages
- **Replaced donut charts with progress bars** for better readability
- **Heat maps** for visual performance analysis
- **Graceful error handling** during SWR revalidation preserves user experience

### 🛠️ Development & Testing

#### Testing Infrastructure
- **Cypress component tests** for UI validation
- **Cypress E2E tests** for user workflows
- **Bun test runner** for unit and integration tests
  - `bun run test` - Run all tests with coverage
  - `bun run test:unit` - Unit tests only
  - `bun run test:query-config` - ClickHouse query config validation
- **Query Config Validation**: Automated testing against multiple ClickHouse versions

#### Code Quality
- **Biome** for consistent formatting and linting
- **Type safety** with TypeScript 5
- **React Compiler** for automatic performance optimizations
- **Husky + lint-staged** for pre-commit checks

#### CI/CD Pipeline
- **GitHub Actions workflows** for automated testing and deployment
- **Claude Code integration** for AI-assisted code review
- **Multi-stage Docker builds** for optimized container images
- **Cloudflare Workers deployment** with automatic URL generation

### 🔄 Breaking Changes

1. **Routing**: `/[host]/overview` → `/overview?host=0`
   - Update bookmarks and API clients to use query parameter format

2. **API - `fetchData()` now requires `hostId`**:
   ```typescript
   // Old
   const data = await fetchData(query, variables)

   // New - hostId is required, not optional
   const data = await fetchData(query, variables, hostId)
   ```

3. **Component Props**: All chart/table components require `hostId` prop
   - `<MyChart hostId={hostId} />` instead of relying on context
   - Prevents prop drilling through explicit prop passing at usage site

4. **Package Manager**: Requires Bun 10.18.2+
   - `bun install` instead of `npm install`
   - `bun run dev` instead of `npm run dev`

### 📦 Dependencies

#### Major Upgrades
- React: 18 → 19
- Next.js: 13 → 15
- Tailwind CSS: 3 → 4
- TypeScript: 4 → 5
- Radix UI: Updated to latest versions with new primitives

#### New Dependencies
- `@dnd-kit/*` - Drag-and-drop functionality for column reordering
- `@xyflow/react` - Zookeeper explorer visualization
- `opennextjs-cloudflare` - Next.js on Cloudflare Workers
- `biome` - Code formatter and linter
- `sonner` - Toast notifications

### 🐛 Bug Fixes

- Fixed host switcher not triggering data refresh on navigation
- Fixed darkmode logo visibility issues
- Fixed cluster routing badge counts
- Fixed E2E test navigation with /tables redirect
- Fixed mock import order for Bun test runner
- Improved error handling in env-utils for client components

### 📊 Monitoring & Observability

- **Query Performance Monitoring**: Enhanced query detail page
- **Cluster Health Metrics**: Expanded system metrics coverage
- **Error Logging**: Better error context and user-friendly messages
- **Table Validation**: Prevents confusing errors from optional tables

### 📝 Documentation

- **Migration Guide**: From v0.1 dynamic routing to v0.2 static routing
- **Cloudflare Workers Deployment**: Complete setup and configuration guide
- **Schema Documentation**: Per-version ClickHouse schema compatibility
- **Development Conventions**: Code organization, patterns, and best practices
- **AI Generated Docs**: Available at zread.ai/chmonitor/chmonitor

### 🎯 Comparison: v0.1.16 → v0.2.0

| Aspect | v0.1.16 | v0.2.0 |
|--------|---------|--------|
| **Architecture** | SSR + Dynamic Routes | Static Site + SWR API |
| **Routing** | `/[host]/overview` | `/overview?host=0` |
| **Build Tool** | Turbopack | Turbopack (same, optimized) |
| **Framework** | React 18 + Next.js 13 | React 19 + Next.js 15 |
| **Package Manager** | PNPM | Bun |
| **Linting** | ESLint + Prettier | Biome |
| **Testing** | Jest (with issues) | Bun test runner + Cypress |
| **Deployment** | Vercel + Docker | Vercel + Docker + Cloudflare Workers |
| **Pages** | ~12 static pages | ~15+ static pages + analytics |
| **Charts** | ~20 charts | ~30+ charts |
| **CDN Caching** | Limited (dynamic routes) | Aggressive (static pages) |
| **Load Time** | ~2-3s | ~0.5-1s (edge cache) |

### ⚠️ Known Issues & Limitations

- **Jest Test Runner**: Currently hangs indefinitely in CI environment
  - Workaround: Using Bun test runner instead
  - Alternative: Cypress for testing until resolved

- **Cloudflare Workers Build**: Requires Webpack instead of Turbopack
  - Performance impact during build (CF Workers compatibility requirement)

### 🔮 Future Improvements

- Real-time query streaming with WebSockets
- Advanced analytics dashboard
- Custom metric definitions
- Query performance history and trends
- Cluster topology visualization
- Advanced access control and RBAC

---

## [0.1.16] - Previous Release

For details on v0.1.x releases, see [GitHub Releases](https://github.com/chmonitor/chmonitor/releases).

### Key Features (v0.1 era)

- Multi-host ClickHouse cluster monitoring
- 20+ metric visualization charts
- Query monitoring and management
- Cluster overview and analytics
- Database and table explorer
- Real-time system metrics
- Docker and Vercel deployment support

---

## Version History

- **0.2.0-beta.4** - Pre-release with migration features
- **0.2.0-beta.3** - Cloudflare Workers support
- **0.2.0-beta.2** - SWR migration improvements
- **0.2.0-beta.1** - Initial static site migration
- **0.1.16** - Final v0.1 release
- **0.1.0** - Initial release
