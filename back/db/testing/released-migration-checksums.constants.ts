/**
 * The sha256 the migration runner records for every migration already merged on main, so already
 * applied to some database (demo stacks, the e2e database, production). The runner refuses to start
 * when one of them changes, comments included: a released migration is never edited, a new one is
 * added instead. Append the checksum of each new migration in the pull request that adds it.
 */
export const RELEASED_MIGRATION_CHECKSUMS: Readonly<Record<string, string>> = {
  '0001_reference_data': '8c04ef5bc6bbd549c20c5eee917c42aca3f96dae581c4eb5762d2bc28edf636d',
  '0002_products': '6b3c7ecc4c6edbea50916611a9181ab84b04506ed8c32ad62d7e09d30abd2b64',
  '0003_pricing_rules': '31ac740fbdb6891822daac29b418b32a055f3cf972c35aeadf3059b49ef20e07',
  '0004_sales': '293a994da2f9f47ad0bfddcd857686ac5b034b18e5cc4023e51c5e30bf6898ba',
  '0005_audit': '383598ec2daaab4bbe7626c95c4383e332584cf06a64013228398d30023f1ccb',
  '0006_app_user': '85b743738796fc615a3926d6f9164b128da9ad8262760feb5af395e392e8af70',
  '0007_audit_time_windows': '27f9f898959efe1fad2ed26dce8d033eb28cbe653236fcca7a842e330f735a43',
  '0008_sale_line_applied_rule': 'ffa5c5518b3f6e34c266eca1222b2cf61fe96f08168aa5a076b8584327a107be',
  '0009_rule_effectiveness_reports':
    'd4fd768e0924ffc28ae3e840c1754bd30d336254cb4e70f3ea40b74da7d5345f',
  '0010_pricing_rule_activity': 'd5f5a36936713812050c474f5913dbfc6b65372e9281c8ef64ae525c36656c1a',
  '0011_rule_effectiveness_hybrid':
    '5bf770cdf9537d03e0f07799a2d248451f84479eb3ffdc1e34830c1f23c20f8e',
  '0012_rule_effectiveness_watermark':
    '5cab643ec1431d0e72a3ef32d72244877e13c59bec47c9bb5341416360c2b89f',
  '0013_published_read_models': '05b05e86e1c9b34d223be73e361fd401236fe1cb493183a099c912c669af645c',
  '0014_report_published_view': '04ccc223df651359e86b1cf4c3460dc795dfd37e0e3e4f69d1f8189258a7a05a',
  '0015_report_rule_usage_view': 'd79a2bc3d60cf98f9d0aba72c183ce4a5b9d0be1a8793f5cb19850bc64a7bd4d',
  '0016_rule_attributed_revenue':
    '27ed1c97b9af87cbd28c39f1373bf911cbe751bf5788bf852f877a8b896fc9b0',
};
