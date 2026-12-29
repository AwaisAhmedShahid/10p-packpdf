targetScope = 'resourceGroup'

@description('Name of the Azure Static Web App resource.')
param appName string = 'tenpearls-packpdf'

@description('Azure region for the Static Web App. Supported regions: centralus, eastus2, eastasia, westeurope, westus2.')
@allowed([
  'centralus'
  'eastus2'
  'eastasia'
  'westeurope'
  'westus2'
])
param location string = 'eastus2'

@description('Static Web App SKU tier. Free works for pure SPA MSAL SSO; Standard adds enterprise SLA and custom auth.')
@allowed([
  'Free'
  'Standard'
])
param skuName string = 'Free'

@description('Optional custom domain (for example: packpdf.10pearls.com). Leave empty to skip.')
param customDomain string = ''

@description('Resource tags applied to Azure resources.')
param tags object = {
  Application: '10Pearls-PackPDF'
  Environment: 'Production'
  ManagedBy: 'Bicep'
  DataClassification: 'ClientSideOnly-NoUploads'
}

resource staticWebApp 'Microsoft.Web/staticSites@2023-12-01' = {
  name: appName
  location: location
  tags: tags
  sku: {
    name: skuName
    tier: skuName
  }
  properties: {
    stagingEnvironmentPolicy: 'Enabled'
    allowConfigFileUpdates: true
    provider: 'GitHub'
    enterpriseGradeCdnStatus: 'Disabled'
  }
}

resource staticWebAppCustomDomain 'Microsoft.Web/staticSites/customDomains@2023-12-01' = if (!empty(customDomain)) {
  parent: staticWebApp
  name: customDomain
  properties: {
    validationMethod: 'cname-delegation'
  }
}

output staticWebAppId string = staticWebApp.id
output defaultHostname string = staticWebApp.properties.defaultHostname
output applicationUrl string = 'https://${staticWebApp.properties.defaultHostname}'
