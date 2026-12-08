# [1.20.0-beta.1](https://github.com/dialpad/dialtone/compare/dialtone-mcp-server/v1.19.0...dialtone-mcp-server/v1.20.0-beta.1) (2026-12-08)


### Bug Fixes

* **Combinator:** DLT-3559 keep the last valid slot render while slot markup is invalid ([#1784](https://github.com/dialpad/dialtone/issues/1784)) ([712960a](https://github.com/dialpad/dialtone/commit/712960a3044706377c18c4872663540849f422e6))
* **Dialtone Mcp Server:** NO-JIRA stop advertising tools listChanged and make the no-skills test run on Node 20 ([f833d4b](https://github.com/dialpad/dialtone/commit/f833d4b95cc8d5f7c2333cbdf1e0274d927fb515))


### Features

* **Dialtone Mcp Server:** NO-JIRA move to the MCP 2.x SDK and serve the use-dialtone skill ([5804f14](https://github.com/dialpad/dialtone/commit/5804f149415728c9d8ce64fb38ed2e5eeeeea3c2))

# [1.19.0](https://github.com/dialpad/dialtone/compare/dialtone-mcp-server/v1.18.0...dialtone-mcp-server/v1.19.0) (2026-12-08)


### Bug Fixes

* **Button, Dialtone Css:** DLT-3998 disabled href/to buttons look disabled and never navigate; fix to without vue-router ([#1787](https://github.com/dialpad/dialtone/issues/1787)) ([4d7f538](https://github.com/dialpad/dialtone/commit/4d7f53876526e478b54d53ef53f39b31ca403061))
* **Button,split Button:** DLT-3960 move the stories and SplitButton internals to the logical icon slots ([#1755](https://github.com/dialpad/dialtone/issues/1755)) ([c45629c](https://github.com/dialpad/dialtone/commit/c45629caf49dca35cfad0007f7a77a294c340754))
* **Dialtone Cli:** DLT-3959 show slot deprecation and its replacement in component output ([#1753](https://github.com/dialpad/dialtone/issues/1753)) ([f9414d4](https://github.com/dialpad/dialtone/commit/f9414d46742b172ed649efed3436b1684b967173))
* **Dialtone Cli:** DLT-3974 show deprecation and discouraged notices for exact utility class lookups ([#1764](https://github.com/dialpad/dialtone/issues/1764)) ([7d9e09e](https://github.com/dialpad/dialtone/commit/7d9e09e00584727a7116d419d7c02dace4d6c4e9))
* **Dialtone Css, Eslint Plugin Dialtone:** DLT-3986 run migrations and link-rendering options through dialtone-migrate ([#1777](https://github.com/dialpad/dialtone/issues/1777)) ([b999a19](https://github.com/dialpad/dialtone/commit/b999a191b3f1dcfcfa80b9d4ce07403feb112d52))
* **Dialtone Css:** DLT-3902 show Less-deprecated classes as deprecated in lookup ([#1770](https://github.com/dialpad/dialtone/issues/1770)) ([6e2f837](https://github.com/dialpad/dialtone/commit/6e2f8371ee4b89772842a61eeba34314e6d408d9))
* **Dialtone Vue,lookup:** DLT-3957 flag the DtButton icon slot as deprecated at the source ([#1752](https://github.com/dialpad/dialtone/issues/1752)) ([599e76a](https://github.com/dialpad/dialtone/commit/599e76a7bb8cc430a24eb733db247e528687f3c1))
* DLT-3946 DLT-3944 pin the fixed migration command and update deprecation guidance ([#1751](https://github.com/dialpad/dialtone/issues/1751)) ([a213590](https://github.com/dialpad/dialtone/commit/a213590f0ebb2ce06b062c2e9d99f2e2cd29e718))
* **Docs:** DLT-3978 keep combobox popovers anchored on direct load ([#1766](https://github.com/dialpad/dialtone/issues/1766)) ([fac5e4e](https://github.com/dialpad/dialtone/commit/fac5e4e7a0fd430eba0d99b2feb3e34c20f254ca))
* **Emoji Picker:** DLT-3488 keep each picker's recently used and custom lists ([#1765](https://github.com/dialpad/dialtone/issues/1765)) ([b26b00d](https://github.com/dialpad/dialtone/commit/b26b00d9892c5cf516148855162e5ebe7285329d))
* **Input:** DLT-3964 keep IME composing text on re-render ([#1761](https://github.com/dialpad/dialtone/issues/1761)) ([5265b4e](https://github.com/dialpad/dialtone/commit/5265b4ecbc7a55050db7055ed608261b4892ead8))
* **Localization:** DLT-3727 switch the Dialtone locale without throwing ([#1735](https://github.com/dialpad/dialtone/issues/1735)) ([431d975](https://github.com/dialpad/dialtone/commit/431d9757360e177ed098a64c710a7de50f314061))
* **Lookup:** DLT-3903 show a deprecated class's replacement in its usage example ([#1772](https://github.com/dialpad/dialtone/issues/1772)) ([776b1df](https://github.com/dialpad/dialtone/commit/776b1df654486822ab452e7cf373a5bf74dfc5b5))


### Code Refactoring

* **Dialtone Query Core:** DLT-3972 share one deprecation note reader with the CLI ([#1769](https://github.com/dialpad/dialtone/issues/1769)) ([5849a8a](https://github.com/dialpad/dialtone/commit/5849a8ad03b6c34002b1b8afa0f9a0c155f59e38))


### Documentation

* **Combobox Multi Select:** DLT-3982 restore filtering in demos ([#1773](https://github.com/dialpad/dialtone/issues/1773)) ([b826854](https://github.com/dialpad/dialtone/commit/b826854440f515d16417836020c981ea23c2a399))
* **Components:** NO-JIRA fix spacing in component examples ([#1762](https://github.com/dialpad/dialtone/issues/1762)) ([a5ce57c](https://github.com/dialpad/dialtone/commit/a5ce57c8289ceac8eed4ee200dc71aac90aedd3e))
* DLT-3987 fix Storybook links, stale agent docs and shipped "later" notes ([#1776](https://github.com/dialpad/dialtone/issues/1776)) ([3cbb95b](https://github.com/dialpad/dialtone/commit/3cbb95b78e084a719f1789b1fb4165d109f2214b))
* **Filter Pill:** DLT-3983 explain how a hidden option leaves the selection and test hidden values ([#1775](https://github.com/dialpad/dialtone/issues/1775)) ([1bd92ae](https://github.com/dialpad/dialtone/commit/1bd92aeff5ea5599c160d11b6ac5296ac3548d0f))
* **Mcp Server:** DLT-3961 name the Dialtone release that flags stack and flow classes in use-dialtone ([#1754](https://github.com/dialpad/dialtone/issues/1754)) ([4e16626](https://github.com/dialpad/dialtone/commit/4e16626509407a514bbbc2ff2b915e84ac9e1eb6))
* **Pagination:** DLT-3962 add a v-model example ([#1759](https://github.com/dialpad/dialtone/issues/1759)) ([f19be87](https://github.com/dialpad/dialtone/commit/f19be87d27d5600089603936cad9d04bc57713db))


### Features

* **Combinator:** DLT-3715 add shareable playground preset URLs ([#1518](https://github.com/dialpad/dialtone/issues/1518)) ([be55051](https://github.com/dialpad/dialtone/commit/be55051f72d88d22a692df51536a402d33490f07))
* **Dialtone Cli:** DLT-3973 mark deprecated slots in prompt JSON output ([#1771](https://github.com/dialpad/dialtone/issues/1771)) ([43a383e](https://github.com/dialpad/dialtone/commit/43a383e04f610f33a1318d4e8395e08d7493de31))
* **Filter Pill:** DLT-3910 add a hidden option field for selected values the menu doesn't offer ([#1774](https://github.com/dialpad/dialtone/issues/1774)) ([abbc92c](https://github.com/dialpad/dialtone/commit/abbc92c3b6e57fd55d949062adec7489b6ff33cf))
* **List Item, Dropdown:** DLT-3991 add href and to links; menuitem rows drop aria-selected; href rows lose underline ([#1786](https://github.com/dialpad/dialtone/issues/1786)) ([0801af4](https://github.com/dialpad/dialtone/commit/0801af4a81771a3d7d0d8bc0c64c95ea36be6819))
* **Lookup:** DLT-3953 show deprecated prop values in search and CLI output ([#1749](https://github.com/dialpad/dialtone/issues/1749)) ([3934b82](https://github.com/dialpad/dialtone/commit/3934b828dd275564f1b2ab19eda0798c0b305f76))
* **Pagination:** DLT-907 emit update:activePage for v-model:active-page ([#1736](https://github.com/dialpad/dialtone/issues/1736)) ([99a74ac](https://github.com/dialpad/dialtone/commit/99a74ac953cee5b37e71c7b154ee3ee4f8906343))

# [1.18.0](https://github.com/dialpad/dialtone/compare/dialtone-mcp-server/v1.17.0...dialtone-mcp-server/v1.18.0) (2026-12-02)


### Bug Fixes

* **Migration:** DLT-3932 stop size-to-layout changing negative, large and shorthand values ([#1740](https://github.com/dialpad/dialtone/issues/1740)) ([6114ba2](https://github.com/dialpad/dialtone/commit/6114ba2cffce0a3f44726c5b88e9ae72268b8c20))


### Features

* **Breadcrumbs:** DLT-3713 support to and href navigation ([#1743](https://github.com/dialpad/dialtone/issues/1743)) ([372b200](https://github.com/dialpad/dialtone/commit/372b200513528b63649fc7e1698e274fd97b659a))
* **Dialtone Vue, Lookup:** DLT-3928 DLT-3931 flag deprecated prop values; check tags, controls and frontmatter ([#1748](https://github.com/dialpad/dialtone/issues/1748)) ([d1d1dac](https://github.com/dialpad/dialtone/commit/d1d1dac883537300eada926081d28be4e3b4a0f8))
* DLT-3939 DLT-3940 DLT-3941 DLT-3942 surface token deprecations in lookup, lint, editor and docs ([#1747](https://github.com/dialpad/dialtone/issues/1747)) ([b28afeb](https://github.com/dialpad/dialtone/commit/b28afeb996c2ef9a1fa4e8444b14e30f9ce555bc))
* **Tokens,dialtone Css:** DLT-3936 DLT-3937 DLT-3938 mark deprecated tokens once, at the source ([#1745](https://github.com/dialpad/dialtone/issues/1745)) ([4ee1604](https://github.com/dialpad/dialtone/commit/4ee1604a424f47116fc65060705e1d0f621d771c))

# [1.17.0](https://github.com/dialpad/dialtone/compare/dialtone-mcp-server/v1.16.1...dialtone-mcp-server/v1.17.0) (2026-12-01)


### Features

* **Tokens:** NO-JIRA add T-Mobile theme for mobile ([#1478](https://github.com/dialpad/dialtone/issues/1478)) ([788fc70](https://github.com/dialpad/dialtone/commit/788fc703de676ee30047cf093b2ac5a6bd050f05))

## [1.16.1](https://github.com/dialpad/dialtone/compare/dialtone-mcp-server/v1.16.0...dialtone-mcp-server/v1.16.1) (2026-12-01)


### Bug Fixes

* **Vue:** DP-207028 repair published type declarations ([#1737](https://github.com/dialpad/dialtone/issues/1737)) ([92900ca](https://github.com/dialpad/dialtone/commit/92900ca5e7526c659cc444af0d1b452422607fa4))

# [1.16.0](https://github.com/dialpad/dialtone/compare/dialtone-mcp-server/v1.15.0...dialtone-mcp-server/v1.16.0) (2026-12-01)


### Bug Fixes

* **Cli,mcp:** DLT-3873 keep deprecated utilities and wrong import routes out of lookup answers ([#1707](https://github.com/dialpad/dialtone/issues/1707)) ([66bd2b9](https://github.com/dialpad/dialtone/commit/66bd2b952c7656fe2b20f729271cd798eb367cf7))
* **Popover, Modal:** DLT-3859 release scroll locks on every exit path ([#1718](https://github.com/dialpad/dialtone/issues/1718)) ([f8896c5](https://github.com/dialpad/dialtone/commit/f8896c51f8cee05abef2c4e05115f57f704e5e43))
* **Popover:** DLT-3884 keep the lock when appended outside the dialog ([#1719](https://github.com/dialpad/dialtone/issues/1719)) ([1438e97](https://github.com/dialpad/dialtone/commit/1438e97c0a60501dd5dd60c8c5e9ed12ef8b1a67))
* **Storybook:** DLT-3867 limit the browser baseline to the CSS target ([#1708](https://github.com/dialpad/dialtone/issues/1708)) ([69fbf7d](https://github.com/dialpad/dialtone/commit/69fbf7d4619d7b1300aa71880464a792e3b991db))
* **Text:** DLT-3871 slide no longer throws without ResizeObserver ([#1705](https://github.com/dialpad/dialtone/issues/1705)) ([130da4e](https://github.com/dialpad/dialtone/commit/130da4e929b7cb84b11c1bd788d8aa222ac4dfbb))
* **Tooltip:** DP-218976 fall back to document.body when anchor root has no body ([#1710](https://github.com/dialpad/dialtone/issues/1710)) ([77fc1ab](https://github.com/dialpad/dialtone/commit/77fc1aba8cda94130fba0e16d1b9a6f0ed084999))


### Documentation

* **Examples:** DLT-3881 migrate legacy component sizes ([#1715](https://github.com/dialpad/dialtone/issues/1715)) ([4d33b2a](https://github.com/dialpad/dialtone/commit/4d33b2a6c39a3242ab2b062b7abab9d09c6e7b27))
* **Links:** DLT-3882 migrate Avatar table links ([#1717](https://github.com/dialpad/dialtone/issues/1717)) ([5430c09](https://github.com/dialpad/dialtone/commit/5430c09a38611cc65157ba3b99a5e9a125afe702))
* **Progress Bar:** DLT-3894 add the DtProgressBar What's New post ([#1721](https://github.com/dialpad/dialtone/issues/1721)) ([55e1842](https://github.com/dialpad/dialtone/commit/55e184229611fd582275f91b3d8aaff6dffc489c))
* **Scrollbar:** DLT-3879 use the radius utility token ([#1713](https://github.com/dialpad/dialtone/issues/1713)) ([1c2a937](https://github.com/dialpad/dialtone/commit/1c2a937511cdb93b1e16da07b53bde18f25aa44b))


### Features

* **Mcp Server:** DLT-3872 ship the use-dialtone skill for consumer projects ([#1706](https://github.com/dialpad/dialtone/issues/1706)) ([d45dc7e](https://github.com/dialpad/dialtone/commit/d45dc7e7bffe9dfaa9253ec634b582609246fd88))
* **Mcp Server:** DLT-3909 add an install-skill command, a policy line in the server instructions and a headless note ([#1733](https://github.com/dialpad/dialtone/issues/1733)) ([620bd6b](https://github.com/dialpad/dialtone/commit/620bd6bffda1b79b081ade69b7c211994421eb38))
* **Progress Bar, Progress Circle:** DLT-3889 DLT-3890 DLT-3891 add DtProgressBar and bring DtProgressCircle to parity ([#1720](https://github.com/dialpad/dialtone/issues/1720)) ([f7f57df](https://github.com/dialpad/dialtone/commit/f7f57df0ea11e1e49602e9779c3413a0fdab21cf))
* **Tabs:** DLT-3878 forward vertical icon slots ([#1716](https://github.com/dialpad/dialtone/issues/1716)) ([af6fe0e](https://github.com/dialpad/dialtone/commit/af6fe0ee143538ebbf4daaea811047140de75b0b))

# [1.15.0](https://github.com/dialpad/dialtone/compare/dialtone-mcp-server/v1.14.0...dialtone-mcp-server/v1.15.0) (2026-11-24)


### Bug Fixes

* **Dropdown, Popover:** DLT-3860 keep the screen-reader close button out of menu keyboard navigation ([#1694](https://github.com/dialpad/dialtone/issues/1694)) ([4bf7e36](https://github.com/dialpad/dialtone/commit/4bf7e36f19e7183ca6fbf4009c3d4ff0eb0f5a48))
* **Phone:** DLT-3858 move formatPhoneNumber to the @dialpad/dialtone/vue3/phone subpath ([#1693](https://github.com/dialpad/dialtone/issues/1693)) ([81d4216](https://github.com/dialpad/dialtone/commit/81d42161af0ff23ee3182e09138f68c04c795849))


### Features

* **Text:** DLT-3825 add slide option for truncated text ([#1660](https://github.com/dialpad/dialtone/issues/1660)) ([ca27995](https://github.com/dialpad/dialtone/commit/ca27995b8143588064be4b9b629305c181f02b4b))

# [1.14.0](https://github.com/dialpad/dialtone/compare/dialtone-mcp-server/v1.13.1...dialtone-mcp-server/v1.14.0) (2026-11-23)


### Features

* **Filter Pill, List Item, Dropdown:** DLT-3842 add disabled, described and grouped options ([#1637](https://github.com/dialpad/dialtone/issues/1637)) ([46e948a](https://github.com/dialpad/dialtone/commit/46e948a707c808b258067e6cce521d5b6026a621))

## [1.13.1](https://github.com/dialpad/dialtone/compare/dialtone-mcp-server/v1.13.0...dialtone-mcp-server/v1.13.1) (2026-11-17)


### Bug Fixes

* **Migration:** DLT-3838 emit DtText variant from the typography migration ([#1586](https://github.com/dialpad/dialtone/issues/1586)) ([9b2946b](https://github.com/dialpad/dialtone/commit/9b2946bd0af02dae0af84956951665da3d747f67))

# [1.13.0](https://github.com/dialpad/dialtone/compare/dialtone-mcp-server/v1.12.0...dialtone-mcp-server/v1.13.0) (2026-11-17)


### Documentation

* **Content:** NO-JIRA use a valid French number in the phone number example ([#1578](https://github.com/dialpad/dialtone/issues/1578)) ([816050a](https://github.com/dialpad/dialtone/commit/816050aa5a78a9e87397eb1d1328244a85b666e0))


### Features

* **Phone:** DLT-3823 add formatPhoneNumber function ([#1576](https://github.com/dialpad/dialtone/issues/1576)) ([bdc36ea](https://github.com/dialpad/dialtone/commit/bdc36ea00add32b7fb0692e13017a48731211efb))
* **Stack:** DLT-3826 add alignSelf prop ([#1581](https://github.com/dialpad/dialtone/issues/1581)) ([0fce80f](https://github.com/dialpad/dialtone/commit/0fce80f912d496f1f4ec5f81be81be6acef3acfa))
* **Toggle:** NO-JIRA default gap ([#1583](https://github.com/dialpad/dialtone/issues/1583)) ([657a951](https://github.com/dialpad/dialtone/commit/657a951291a3b996072ad5083601b239097a8749))

# [1.12.0](https://github.com/dialpad/dialtone/compare/dialtone-mcp-server/v1.11.0...dialtone-mcp-server/v1.12.0) (2026-11-13)


### Bug Fixes

* **Cli:** DLT-3739 remove scratch docs and correct result labels ([#1543](https://github.com/dialpad/dialtone/issues/1543)) ([608a255](https://github.com/dialpad/dialtone/commit/608a2550b0f0a4473dea8be74d2d85e1558578b7))
* **Filter Pill:** DLT-3735 fix custom content mounting and localize summaries ([#1541](https://github.com/dialpad/dialtone/issues/1541)) ([47f9ec2](https://github.com/dialpad/dialtone/commit/47f9ec2e208da3cbf793bb557c57e40e7b4ce37d))


### Documentation

* **Action Language:** NO-JIRA fix typos and examples that break the page's own rules ([#1547](https://github.com/dialpad/dialtone/issues/1547)) ([880af47](https://github.com/dialpad/dialtone/commit/880af47fb87911c9eca36d860ae194e994af83ee))


### Features

* **Dropdown,popover,list Item:** DLT-3738 add menu choices and logical visibility ([#1542](https://github.com/dialpad/dialtone/issues/1542)) ([8492354](https://github.com/dialpad/dialtone/commit/84923549d4a37ea1239a38dab33b98193379f995))
* **Filter Pill:** DLT-3736 add controlled selection ([#1577](https://github.com/dialpad/dialtone/issues/1577)) ([73afd3b](https://github.com/dialpad/dialtone/commit/73afd3b6a510d412ee04c0c74171af2f1121e025))

# [1.11.0](https://github.com/dialpad/dialtone/compare/dialtone-mcp-server/v1.10.0...dialtone-mcp-server/v1.11.0) (2026-11-10)


### Bug Fixes

* **Avatar,badge,modal:** DLT-3568 re-evaluate slot presence reactively ([#1519](https://github.com/dialpad/dialtone/issues/1519)) ([6e732fe](https://github.com/dialpad/dialtone/commit/6e732feab5402f291d2479bc7516c9ebcf2ca5ee))
* **Combinator:** DLT-3669 correct split-button and text-list presets ([#1516](https://github.com/dialpad/dialtone/issues/1516)) ([815d9e9](https://github.com/dialpad/dialtone/commit/815d9e9c765bce529d2ee5170bdacf3628352815))
* **Combinator:** DLT-3721 modernize preset APIs ([#1533](https://github.com/dialpad/dialtone/issues/1533)) ([e82f7c5](https://github.com/dialpad/dialtone/commit/e82f7c53fb711dec675bb2b875ceec25379eba87))
* **Combinator:** DLT-3731 preserve default-slot copy scope ([#1532](https://github.com/dialpad/dialtone/issues/1532)) ([f3ee537](https://github.com/dialpad/dialtone/commit/f3ee537a64583f8a7dc8769bf25878d368668e0d))
* **Dialtone Css:** DLT-3718 retain grouped public utility selectors ([#1513](https://github.com/dialpad/dialtone/issues/1513)) ([a1246d5](https://github.com/dialpad/dialtone/commit/a1246d5f4845f5011adbf79ce3743c2149bc6327))
* **Dialtone Css:** DLT-3723 show slider marks in Safari without overflow-clip-margin ([#1521](https://github.com/dialpad/dialtone/issues/1521)) ([f44f1f5](https://github.com/dialpad/dialtone/commit/f44f1f55235b1a020d8b7466f7140717c574ff60))
* **Dropdown,combinator:** DLT-3719 correct anchor bindings and presets ([#1514](https://github.com/dialpad/dialtone/issues/1514)) ([abb11d5](https://github.com/dialpad/dialtone/commit/abb11d54c96a8d500ad8391bbcd19d5fcc19c039))
* **Loader:** DLT-3729 name loaders for assistive technology ([#1530](https://github.com/dialpad/dialtone/issues/1530)) ([2cdaee5](https://github.com/dialpad/dialtone/commit/2cdaee5cac514a2fc47d2b00eed9b9f5c0c4c09f))
* **Storybook:** DLT-3730 correct composed demo labels and list markup ([#1531](https://github.com/dialpad/dialtone/issues/1531)) ([d1501be](https://github.com/dialpad/dialtone/commit/d1501be101d4e961aa55fce629aaef8a9dff427e))
* **Vue,combinator:** DLT-3669 document supported preset APIs ([#1517](https://github.com/dialpad/dialtone/issues/1517)) ([1d764e6](https://github.com/dialpad/dialtone/commit/1d764e6870eb638c9dd1b1d61f0c576cd5f80423))


### Code Refactoring

* **Dialtone Tokens:** NO-JIRA stop syncing the unrestricted variable collection ([#1526](https://github.com/dialpad/dialtone/issues/1526)) ([9702d20](https://github.com/dialpad/dialtone/commit/9702d20f7613e24e8f8389f89e2f5ab975e9eacd))


### Documentation

* **Dialtone Documentation:** DLT-3733 update authored examples to current APIs ([#1536](https://github.com/dialpad/dialtone/issues/1536)) ([cdb82fa](https://github.com/dialpad/dialtone/commit/cdb82fae6c85c531e78c0d22b2342bb5d42fbf33))
* **Input:** DLT-3716 correct validation message type ([#1510](https://github.com/dialpad/dialtone/issues/1510)) ([c5d6716](https://github.com/dialpad/dialtone/commit/c5d67168eea0f6825a3f4e7dd390b4d67eced4b2))
* **Modal:** DLT-3720 correct backdrop dismissal guidance ([#1512](https://github.com/dialpad/dialtone/issues/1512)) ([456bb5f](https://github.com/dialpad/dialtone/commit/456bb5f1b2fc4599c6323b6e44ac1c24ef419a17))
* **Storybook:** DLT-3725 correct accessibility examples ([#1529](https://github.com/dialpad/dialtone/issues/1529)) ([2359ca5](https://github.com/dialpad/dialtone/commit/2359ca5421b53a4e18cd9c62688ec92978192ed9))


### Features

* **Migration:** DLT-3516 convert Text kind and size to variant ([#1539](https://github.com/dialpad/dialtone/issues/1539)) ([11b76f9](https://github.com/dialpad/dialtone/commit/11b76f95401735cf96735498543df35b5df260df))

# [1.10.0](https://github.com/dialpad/dialtone/compare/dialtone-mcp-server/v1.9.0...dialtone-mcp-server/v1.10.0) (2026-11-03)


### Bug Fixes

* **Cli,mcp:** DLT-3708 link update notices to installation guidance ([#1503](https://github.com/dialpad/dialtone/issues/1503)) ([8eb270a](https://github.com/dialpad/dialtone/commit/8eb270aee38bb4cd9ee3ebc948a0a629f7a1e0fa))
* **Dialtone Cli, Dialtone Mcp Server:** DLT-3670 release bundled data when its sources change ([#1474](https://github.com/dialpad/dialtone/issues/1474)) ([3a9e0bc](https://github.com/dialpad/dialtone/commit/3a9e0bcd4d1e2831c2f8357675593cbda909fe26))
* **Dialtone Docs:** DLT-3692 preserve usage recommendation labels ([#1494](https://github.com/dialpad/dialtone/issues/1494)) ([a5736c4](https://github.com/dialpad/dialtone/commit/a5736c4d88ccdaa4631afcac96176bdce54e4d7b))
* **Dialtone Tokens:** DLT-3682 flatten alpha-modified colours whose target is translucent ([#1489](https://github.com/dialpad/dialtone/issues/1489)) ([c82fb4a](https://github.com/dialpad/dialtone/commit/c82fb4a2649b2bb995e045fc119e0a2f0e3ad061))
* **Dialtone Tokens:** DLT-3697 scope foreground colours for strokes ([#1495](https://github.com/dialpad/dialtone/issues/1495)) ([0222d48](https://github.com/dialpad/dialtone/commit/0222d481b0a2fa0b9e7f6b63bdf12d73d100f298))
* **Docs:** DLT-3669 accept documented native attributes ([#1508](https://github.com/dialpad/dialtone/issues/1508)) ([b628395](https://github.com/dialpad/dialtone/commit/b628395ac0248df5e3670c34d7576b919a83687d))


### Documentation

* **Cli,mcp:** DLT-3709 centralize assistant lookup instructions ([#1509](https://github.com/dialpad/dialtone/issues/1509)) ([fadcaa6](https://github.com/dialpad/dialtone/commit/fadcaa6b59cb3e5fbe597464d7c8a27f5733a2fc))
* **Dialtone Documentation:** DLT-3673 add DtSlider What's New post ([#1501](https://github.com/dialpad/dialtone/issues/1501)) ([d83bccd](https://github.com/dialpad/dialtone/commit/d83bccdd1f6498b9999636093c6fb43441d56f1a))
* **Dialtone Documentation:** NO-JIRA add Figma styles What's New post ([#1497](https://github.com/dialpad/dialtone/issues/1497)) ([2bd2dba](https://github.com/dialpad/dialtone/commit/2bd2dbad6cc7fa07950b78f6195bf6fcc6ca4070))
* **Dialtone Documentation:** NO-JIRA publish Figma variables What's New post ([#1496](https://github.com/dialpad/dialtone/issues/1496)) ([46fc1eb](https://github.com/dialpad/dialtone/commit/46fc1eb28b31b64188b74b48143ba9958ecfa911))
* **Dialtone:** DLT-3695 repair public assistant setup ([#1500](https://github.com/dialpad/dialtone/issues/1500)) ([25e11cb](https://github.com/dialpad/dialtone/commit/25e11cb616e340dae69f61958bf2a69732bedbc4))
* DLT-3662 homepage brand follow-ups ([#1479](https://github.com/dialpad/dialtone/issues/1479)) ([6b1f946](https://github.com/dialpad/dialtone/commit/6b1f94625e0fa59775b574f646e6c4cc5db056cf))


### Features

* **Cli,mcp:** DLT-3711 connect examples to existing documentation ([#1507](https://github.com/dialpad/dialtone/issues/1507)) ([46f1351](https://github.com/dialpad/dialtone/commit/46f13512e786a374a7cce6bb9c1099507fc06e4f))
* **Dialtone Docs:** DLT-3666 extend source example delivery and coverage ([#1491](https://github.com/dialpad/dialtone/issues/1491)) ([f90b20d](https://github.com/dialpad/dialtone/commit/f90b20dfbe055d88124108d702cc75ebb9309cca))
* **Dialtone Docs:** DLT-3667 generate Combinator preset examples from curated sources ([#1493](https://github.com/dialpad/dialtone/issues/1493)) ([6749f8a](https://github.com/dialpad/dialtone/commit/6749f8afed5fea8fce082e513015ed610ae44c74))
* **Dialtone Docs:** DLT-3710 deliver source-driven component examples ([#1505](https://github.com/dialpad/dialtone/issues/1505)) ([945ded7](https://github.com/dialpad/dialtone/commit/945ded7084f2662936669f8bf25330643eb90f32))
* **Loader:** DLT-3619 replace spinner with dot loader ([#1464](https://github.com/dialpad/dialtone/issues/1464)) ([0c46fc6](https://github.com/dialpad/dialtone/commit/0c46fc67f79fd9a881dd4cf98f219edb0ce4ed6e))

# [1.9.0](https://github.com/dialpad/dialtone/compare/dialtone-mcp-server/v1.8.0...dialtone-mcp-server/v1.9.0) (2026-10-27)


### Bug Fixes

* **Dialtone Query Core:** DLT-3672 find components in contextual keyword searches ([#1476](https://github.com/dialpad/dialtone/issues/1476)) ([81bb86d](https://github.com/dialpad/dialtone/commit/81bb86d55312cc5675cd5e9ef95f14cfdb554c7e))


### Features

* **Dialtone Cli, Dialtone Mcp Server:** DLT-2711 retrieve documentation examples with complete setup ([#1473](https://github.com/dialpad/dialtone/issues/1473)) ([f4d6b67](https://github.com/dialpad/dialtone/commit/f4d6b67967ddbe0c811943a9f543fdcc602a35bb))
* **Dialtone Mcp Server:** DLT-3654 resolve installed project data ([#1471](https://github.com/dialpad/dialtone/issues/1471)) ([d098c6b](https://github.com/dialpad/dialtone/commit/d098c6bd2636cf9efaa12cee1a6c51177fc2b2f4))

# [1.8.0](https://github.com/dialpad/dialtone/compare/dialtone-mcp-server/v1.7.0...dialtone-mcp-server/v1.8.0) (2026-10-20)


### Bug Fixes

* **Dialtone Query Core, Dialtone Docs:** DLT-3085 retrieve directive guidance ([#1463](https://github.com/dialpad/dialtone/issues/1463)) ([d28b2f7](https://github.com/dialpad/dialtone/commit/d28b2f70c004937758ebb85070a525d0a4b4c8ef))


### Features

* **Dialtone Query Core:** DLT-3659 share curated discovery keywords ([#1472](https://github.com/dialpad/dialtone/issues/1472)) ([1033549](https://github.com/dialpad/dialtone/commit/1033549e2ec8087fee4adced26c9293d04a02953))

# [1.7.0](https://github.com/dialpad/dialtone/compare/dialtone-mcp-server/v1.6.0...dialtone-mcp-server/v1.7.0) (2026-10-15)


### Bug Fixes

* **Dialtone Query Core:** DLT-3651 align search and migration guidance ([#1461](https://github.com/dialpad/dialtone/issues/1461)) ([84ac078](https://github.com/dialpad/dialtone/commit/84ac078aa8f09fde46fecb9c1bc71e1f275f35dc))


### Features

* **Dialtone Mcp Server:** DLT-3650 add complete API retrieval and provenance ([#1462](https://github.com/dialpad/dialtone/issues/1462)) ([c23dc8c](https://github.com/dialpad/dialtone/commit/c23dc8c3cc4aa99aabf3651a0d024ce7bb935609))

# [1.6.0](https://github.com/dialpad/dialtone/compare/dialtone-mcp-server/v1.5.0...dialtone-mcp-server/v1.6.0) (2026-10-13)


### Bug Fixes

* **Dialtone Mcp Server, Dialtone Cli:** DLT-3655 unblock startup and shared releases ([#1454](https://github.com/dialpad/dialtone/issues/1454)) ([2f72801](https://github.com/dialpad/dialtone/commit/2f728014ed1964152f08d47361dd617383a4e026))
* **Dialtone Mcp Server, Dialtone Query Core:** DLT-3640 correct guidance and version metadata ([#1452](https://github.com/dialpad/dialtone/issues/1452)) ([6dcebc5](https://github.com/dialpad/dialtone/commit/6dcebc5dd6adc2e9b1dbf1c27901dd1bbf27e578))


### Features

* **Dialtone Cli, Dialtone Query Core:** DLT-3639 select exact component names and use the project's Dialtone data ([#1449](https://github.com/dialpad/dialtone/issues/1449)) ([1c236be](https://github.com/dialpad/dialtone/commit/1c236be653cae4fa0d252f0ff88546621907f9a3))
* **Dialtone Query Core:** DLT-3649 align public component identity ([#1455](https://github.com/dialpad/dialtone/issues/1455)) ([94d7d56](https://github.com/dialpad/dialtone/commit/94d7d560a53403c22069b5724e213e10087badb8))

# [1.5.0](https://github.com/dialpad/dialtone/compare/dialtone-mcp-server/v1.4.0...dialtone-mcp-server/v1.5.0) (2026-09-16)


### Features

* DLT-2979 dialtone version 10 upgrade ([#1426](https://github.com/dialpad/dialtone/issues/1426)) ([21b5032](https://github.com/dialpad/dialtone/commit/21b50328e54a528fc961fc62b27b0460e4f3bf80))

# [1.5.0-next.3](https://github.com/dialpad/dialtone/compare/dialtone-mcp-server/v1.5.0-next.2...dialtone-mcp-server/v1.5.0-next.3) (2026-07-22)


### Code Refactoring

* **Dialtone Vue,dialtone Css:** DLT-3536 clean up remaining legacy prop migration references ([#1374](https://github.com/dialpad/dialtone/issues/1374)) ([0629638](https://github.com/dialpad/dialtone/commit/062963833663ebefcf04799b983cb43efa7d3748))

# [1.5.0-next.2](https://github.com/dialpad/dialtone/compare/dialtone-mcp-server/v1.5.0-next.1...dialtone-mcp-server/v1.5.0-next.2) (2026-07-13)


### Features

* **Box:** DLT-3523 add positioning props to DtBox ([#1355](https://github.com/dialpad/dialtone/issues/1355)) ([68a6570](https://github.com/dialpad/dialtone/commit/68a65701a8d3ae9c09341d0c80007b7fa8a69441))

# [1.5.0-next.1](https://github.com/dialpad/dialtone/compare/dialtone-mcp-server/v1.4.0...dialtone-mcp-server/v1.5.0-next.1) (2026-06-04)


### Documentation

* **Css Utilities:** DLT-3337 migrate internal utility-class consumers to token-indexed names and rewrite radius docs ([#1212](https://github.com/dialpad/dialtone/issues/1212)) ([d675238](https://github.com/dialpad/dialtone/commit/d675238409adf887a60b783b5aa045cde8e15944))


### Features

* **Tokens:** DLT-2937 introduce spacing and layout token systems ([#1045](https://github.com/dialpad/dialtone/issues/1045)) ([de23e12](https://github.com/dialpad/dialtone/commit/de23e1260a2b2f7e96469255147c86e2522c632e))
* **Tokens:** update color ramps and consumer color migration tools DLT-3004 DLT-3005 DLT-3006 DLT-3007 DLT-3008 ([#1054](https://github.com/dialpad/dialtone/issues/1054)) ([28cb1de](https://github.com/dialpad/dialtone/commit/28cb1de09ea18abd8ffa79e99d23866d861df111))


### Reverts

* remove accidental next-shadows commits from next ([868a502](https://github.com/dialpad/dialtone/commit/868a502fbd08713845bbd19d9af043f4d778ab4f))

# [1.4.0](https://github.com/dialpad/dialtone/compare/dialtone-mcp-server/v1.3.0...dialtone-mcp-server/v1.4.0) (2026-05-26)


### Features

* **Mcp Server, Query Core, Dialtone Docs, Dialtone Cli:** DLT-3416 add search_documentation tool ([#1259](https://github.com/dialpad/dialtone/issues/1259)) ([ef1d5a8](https://github.com/dialpad/dialtone/commit/ef1d5a897df670200c8a7f0c34ed47c430e3ed35))


# [1.4.0-next.2](https://github.com/dialpad/dialtone/compare/dialtone-mcp-server/v1.4.0-next.1...dialtone-mcp-server/v1.4.0-next.2) (2026-06-02)


### Documentation

* **Css Utilities:** DLT-3337 migrate internal utility-class consumers to token-indexed names and rewrite radius docs ([#1212](https://github.com/dialpad/dialtone/issues/1212)) ([d675238](https://github.com/dialpad/dialtone/commit/d675238409adf887a60b783b5aa045cde8e15944))


### Features

* **Mcp Server, Query Core, Dialtone Docs, Dialtone Cli:** DLT-3416 add search_documentation tool ([#1259](https://github.com/dialpad/dialtone/issues/1259)) ([ef1d5a8](https://github.com/dialpad/dialtone/commit/ef1d5a897df670200c8a7f0c34ed47c430e3ed35))

# [1.4.0-next.1](https://github.com/dialpad/dialtone/compare/dialtone-mcp-server/v1.3.0...dialtone-mcp-server/v1.4.0-next.1) (2026-04-03)


### Features

* **Tokens:** DLT-2937 introduce spacing and layout token systems ([#1045](https://github.com/dialpad/dialtone/issues/1045)) ([de23e12](https://github.com/dialpad/dialtone/commit/de23e1260a2b2f7e96469255147c86e2522c632e))
* **Tokens:** update color ramps and consumer color migration tools DLT-3004 DLT-3005 DLT-3006 DLT-3007 DLT-3008 ([#1054](https://github.com/dialpad/dialtone/issues/1054)) ([28cb1de](https://github.com/dialpad/dialtone/commit/28cb1de09ea18abd8ffa79e99d23866d861df111))

# [1.3.0](https://github.com/dialpad/dialtone/compare/dialtone-mcp-server/v1.2.1...dialtone-mcp-server/v1.3.0) (2026-03-31)


### Features

* **Dialtone Cli,dialtone Query Core:** DLT-3163 extract query core and add CLI ([#1142](https://github.com/dialpad/dialtone/issues/1142)) ([65090e6](https://github.com/dialpad/dialtone/commit/65090e6dc215084677e05fa50eb1ba0de72c61d8))

## [1.2.1](https://github.com/dialpad/dialtone/compare/dialtone-mcp-server/v1.2.0...dialtone-mcp-server/v1.2.1) (2026-01-08)


### Bug Fixes

* NO-JIRA node 24 issues ([1abd97c](https://github.com/dialpad/dialtone/commit/1abd97cc4b7ad582a6d67bd97ca7ae11c65cada1))

# [1.2.0](https://github.com/dialpad/dialtone/compare/dialtone-mcp-server/v1.1.0...dialtone-mcp-server/v1.2.0) (2025-11-13)


### Bug Fixes

* **Mcp Server:** DLT-2840 correct installation instructions and improve documentation ([#969](https://github.com/dialpad/dialtone/issues/969)) ([04943af](https://github.com/dialpad/dialtone/commit/04943afc6bc9fa0ac6f672d01d2fa26f5713dfb5))


### Features

* **Mcp Server:** DLT-2837 add icon search tool ([#967](https://github.com/dialpad/dialtone/issues/967)) ([25d4d7d](https://github.com/dialpad/dialtone/commit/25d4d7dccce543473342cd2b4211cefbb732e486))

# [1.1.0](https://github.com/dialpad/dialtone/compare/dialtone-mcp-server/v1.0.2...dialtone-mcp-server/v1.1.0) (2025-11-05)


### Features

* **Mcp Server:** DLT-2787 implement 3-tool search architecture with smart filtering ([#951](https://github.com/dialpad/dialtone/issues/951)) ([74fe422](https://github.com/dialpad/dialtone/commit/74fe42280994bcce2c07834b6e9ccca98de8764b))

## [1.0.2](https://github.com/dialpad/dialtone/compare/dialtone-mcp-server/v1.0.1...dialtone-mcp-server/v1.0.2) (2025-10-17)


### Bug Fixes

* NO-JIRA publish mcp server to npm ([#947](https://github.com/dialpad/dialtone/issues/947)) ([f6e9c4f](https://github.com/dialpad/dialtone/commit/f6e9c4f18487e9cc65736b86ba91dea5f069d6b2))

## [1.0.1](https://github.com/dialpad/dialtone/compare/dialtone-mcp-server/v1.0.0...dialtone-mcp-server/v1.0.1) (2025-09-24)


### Bug Fixes

* **Mcp Server:** NO-JIRA import JSON files on build ([#925](https://github.com/dialpad/dialtone/issues/925)) ([e23676a](https://github.com/dialpad/dialtone/commit/e23676ab7dcea013b3146a75141fd7602b37bf24))

# 1.0.0 (2025-09-17)


### Features

* **Mcp Server:** DLT-2707 add basic MCP server ([#914](https://github.com/dialpad/dialtone/issues/914)) ([3658e51](https://github.com/dialpad/dialtone/commit/3658e51689e541de91822656b5e8c73b1aa56be3))
* **Mcp Server:** DLT-2708 add JSON context to MCP server ([#918](https://github.com/dialpad/dialtone/issues/918)) ([d2221b4](https://github.com/dialpad/dialtone/commit/d2221b4e3a5262f71324fa2e1dfff3b8df91eac5))
\n# [1.3.0-next.2](https://github.com/dialpad/dialtone/compare/dialtone-mcp-server/v1.3.0-next.1...dialtone-mcp-server/v1.3.0-next.2) (2026-03-25)


### Features

* **Dialtone Cli,dialtone Query Core:** DLT-3163 extract query core and add CLI ([#1142](https://github.com/dialpad/dialtone/issues/1142)) ([65090e6](https://github.com/dialpad/dialtone/commit/65090e6dc215084677e05fa50eb1ba0de72c61d8))

# [1.3.0-next.1](https://github.com/dialpad/dialtone/compare/dialtone-mcp-server/v1.2.1...dialtone-mcp-server/v1.3.0-next.1) (2026-03-02)


### Features

* **Tokens:** DLT-2937 introduce spacing and layout token systems ([#1045](https://github.com/dialpad/dialtone/issues/1045)) ([de23e12](https://github.com/dialpad/dialtone/commit/de23e1260a2b2f7e96469255147c86e2522c632e))
* **Tokens:** update color ramps and consumer color migration tools DLT-3004 DLT-3005 DLT-3006 DLT-3007 DLT-3008 ([#1054](https://github.com/dialpad/dialtone/issues/1054)) ([28cb1de](https://github.com/dialpad/dialtone/commit/28cb1de09ea18abd8ffa79e99d23866d861df111))

## [1.2.1](https://github.com/dialpad/dialtone/compare/dialtone-mcp-server/v1.2.0...dialtone-mcp-server/v1.2.1) (2026-01-08)


### Bug Fixes

* NO-JIRA node 24 issues ([1abd97c](https://github.com/dialpad/dialtone/commit/1abd97cc4b7ad582a6d67bd97ca7ae11c65cada1))

# [1.2.0](https://github.com/dialpad/dialtone/compare/dialtone-mcp-server/v1.1.0...dialtone-mcp-server/v1.2.0) (2025-11-13)


### Bug Fixes

* **Mcp Server:** DLT-2840 correct installation instructions and improve documentation ([#969](https://github.com/dialpad/dialtone/issues/969)) ([04943af](https://github.com/dialpad/dialtone/commit/04943afc6bc9fa0ac6f672d01d2fa26f5713dfb5))


### Features

* **Mcp Server:** DLT-2837 add icon search tool ([#967](https://github.com/dialpad/dialtone/issues/967)) ([25d4d7d](https://github.com/dialpad/dialtone/commit/25d4d7dccce543473342cd2b4211cefbb732e486))

# [1.1.0](https://github.com/dialpad/dialtone/compare/dialtone-mcp-server/v1.0.2...dialtone-mcp-server/v1.1.0) (2025-11-05)


### Features

* **Mcp Server:** DLT-2787 implement 3-tool search architecture with smart filtering ([#951](https://github.com/dialpad/dialtone/issues/951)) ([74fe422](https://github.com/dialpad/dialtone/commit/74fe42280994bcce2c07834b6e9ccca98de8764b))

## [1.0.2](https://github.com/dialpad/dialtone/compare/dialtone-mcp-server/v1.0.1...dialtone-mcp-server/v1.0.2) (2025-10-17)


### Bug Fixes

* NO-JIRA publish mcp server to npm ([#947](https://github.com/dialpad/dialtone/issues/947)) ([f6e9c4f](https://github.com/dialpad/dialtone/commit/f6e9c4f18487e9cc65736b86ba91dea5f069d6b2))

## [1.0.1](https://github.com/dialpad/dialtone/compare/dialtone-mcp-server/v1.0.0...dialtone-mcp-server/v1.0.1) (2025-09-24)


### Bug Fixes

* **Mcp Server:** NO-JIRA import JSON files on build ([#925](https://github.com/dialpad/dialtone/issues/925)) ([e23676a](https://github.com/dialpad/dialtone/commit/e23676ab7dcea013b3146a75141fd7602b37bf24))

# 1.0.0 (2025-09-17)


### Features

* **Mcp Server:** DLT-2707 add basic MCP server ([#914](https://github.com/dialpad/dialtone/issues/914)) ([3658e51](https://github.com/dialpad/dialtone/commit/3658e51689e541de91822656b5e8c73b1aa56be3))
* **Mcp Server:** DLT-2708 add JSON context to MCP server ([#918](https://github.com/dialpad/dialtone/issues/918)) ([d2221b4](https://github.com/dialpad/dialtone/commit/d2221b4e3a5262f71324fa2e1dfff3b8df91eac5))
