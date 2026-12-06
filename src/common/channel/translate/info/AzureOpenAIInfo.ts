import openAIInfo from './OpenAIInfo'

export default {
  name: 'AzureOpenAI翻译',
  isKey: true,
  isOneAppKey: true,
  defaultInfo: {
    model: 'gpt-3.5-turbo',
    endpoint: '',
    deploymentName: ''
  },
  languageList: openAIInfo.languageList
}
