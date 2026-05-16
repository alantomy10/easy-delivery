import os
import re

base_paths = [
    r"e:\Projects\EasyDelivery\MobileApp\src\screens\agent",
    r"e:\Projects\EasyDelivery\MobileApp\src\screens\manager"
]

for base_path in base_paths:
    for f in os.listdir(base_path):
        if f.endswith(".tsx"):
            full_path = os.path.join(base_path, f)
            with open(full_path, 'r', encoding='utf-8') as file:
                content = file.read()
            
            # Replace imports
            content = re.sub(r"from '\.\./(constants|store|services|types)", r"from '../../\1", content)
            
            with open(full_path, 'w', encoding='utf-8') as file:
                file.write(content)

detail_path = r"e:\Projects\EasyDelivery\MobileApp\src\screens\agent\AgentOrderDetailsScreen.tsx"
with open(detail_path, 'r', encoding='utf-8') as file:
    content = file.read()
content = content.replace("(order.items || []).map((item, i)", "(order.items || []).map((item: any, i: number)")
with open(detail_path, 'w', encoding='utf-8') as file:
    file.write(content)

route_path = r"e:\Projects\EasyDelivery\MobileApp\src\screens\agent\AgentRouteScreen.tsx"
with open(route_path, 'r', encoding='utf-8') as file:
    content = file.read()
content = content.replace("find(s => s.status", "find((s: any) => s.status")
content = content.replace("route?.stops.map((stop, i) =>", "route?.stops.map((stop: any, i: number) =>")
with open(route_path, 'w', encoding='utf-8') as file:
    file.write(content)

print("Fixes applied.")
