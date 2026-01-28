from langchain_ollama import ChatOllama

llm = ChatOllama(model="aryu:3b")

reponse = llm.invoke( """
    input: {
    "Disease": "Influenza",
    }
""")
print(reponse.content) 