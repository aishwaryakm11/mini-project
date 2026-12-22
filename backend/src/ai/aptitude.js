// Fixed problem forms keep the answer key independently computable.
const levels=['Easy','Medium','Difficult'];
function questions(n){
 const k=n+2, speed=25+n, unit=8+n%17, profit=10+n, red=2+n%7, total=red+3+n;
 const probability=100*red*(red-1)/(total*(total-1));
 const sum=n%10+2;
 const outcomes=Array.from({length:6},(_,i)=>sum-i-1).filter(j=>j>=1&&j<=6).length;
 return [
 ['What is 20% of '+(50*n)+'?',10*n,'Divide by five.'],
 ['Find the average of '+[n,n+4,n+8].join(', ')+'.',n+4,'The middle of three equally spaced numbers is their mean.'],
 ['Split '+(5*n)+' in the ratio 2:3. Find the smaller part.',2*n,'Multiply the total by 2/5.'],
 ['A bus covers '+(speed*n)+' km in '+n+' hours. Find its speed in km/h.',speed,'Divide distance by time.'],
 ['Find simple interest on Rs '+(100*n)+' at 5% for 2 years.',10*n,'Principal times rate times years.'],
 ['What follows in the arithmetic sequence '+[n,n+3,n+6].join(', ')+'?',n+9,'Add three.'],
 ['How many minutes are in '+n+' hours and 15 minutes?',60*n+15,'Each hour has sixty minutes.'],
 ['If '+n+' pens cost Rs '+(unit*n)+', how much do five cost?',5*unit,'Five times the unit price.'],
 ['What is the perimeter of a square with side '+n+' cm?',4*n,'Add all four sides.'],
 ['How many integers from 1 through '+(3*n)+' are multiples of 3?',n,'Divide the upper bound by three.'],
 ['After a 20% discount the price is Rs '+(80*n)+'. Find the original price.',100*n,'Divide by 0.8.'],
 ['A number increases by 25% to '+(5*n)+'. Find the starting number.',4*n,'The original equals four fifths of the final value.'],
 ['A car travels equal distances at '+(3*n)+' and '+(6*n)+' km/h. Find average speed in km/h.',4*n,'Divide twice the distance by the two travel times combined.'],
 ['If '+n+' workers take '+(3*k)+' days, how many days do '+(3*n)+' equally productive workers take?',k,'Total worker-days are constant.'],
 ['Two consecutive odd numbers sum to '+(4*n)+'. Find the larger.',2*n+1,'Add one to half their sum.'],
 ['A bag contains '+(100-n)+' red and '+n+' blue balls. Find the percentage chance of drawing blue.',n,'Divide the blue count by the total of 100, then multiply by 100.'],
 ['A student ranks '+n+' from the top and '+(n+5)+' from the bottom, without ties. How many students are there?',2*n+4,'Add ranks and subtract one.'],
 ['One tap fills a tank in '+(2*n)+' minutes. How many minutes do two identical taps take together?',n,'Double the rate.'],
 ['Find the next term if consecutive differences increase by two: '+[n,n+2,n+6,n+12].join(', ')+'.',n+20,'Add eight.'],
 ['A shop buys books at Rs 200 each and sells each at Rs '+(200+profit*2)+'. Find profit percent.',profit,'Divide profit per book by 200 and multiply by 100.'],
 ['A price of Rs '+(100*n)+' rises 20% then falls 20%. Find the final price.',96*n,'Multiply by 1.2 and then 0.8.'],
 ['Pipes fill a tank in '+(3*n)+' and '+(6*n)+' minutes. How long together, in minutes?',2*n,'Add the reciprocal rates and invert.'],
 ['Find compound interest on Rs '+(100*n)+' for 2 years at 10% compounded annually.',21*n,'Subtract principal from principal times 1.21.'],
 ['How many distinct pairs can be formed from '+k+' candidates?',k*(k-1)/2,'Use k times (k minus one) divided by two.'],
 ['Two standard dice are rolled '+n+' times. Across all rolls, how many ordered outcomes (roll number, die one, die two) have a sum of '+sum+' on the dice?',outcomes*n,'Each roll has '+outcomes+' valid pairs. Multiply by the number of rolls.'],
 ['In a class of '+(10*n)+', '+(6*n)+' know Java, '+(5*n)+' know SQL and '+n+' know neither. How many know both?',2*n,'Subtract the union from the sum of the two counts.'],
 ['A train at 72 km/h passes a pole in '+n+' seconds and a platform in '+(3*n)+' seconds. Find platform length in metres.',40*n,'Multiply the extra time by 20 metres per second.'],
 ['A boat moves at 12 km/h in still water. Current is 4 km/h. Find total hours for '+(16*n)+' km each way.',3*n,'Add distance divided by 16 and distance divided by 8.'],
 ['A team average rises from 40 to 42 after adding one player to '+n+' players. Find the new player score.',42+2*n,'Subtract the old total from the new total.'],
 ['A bag has '+red+' red and '+(total-red)+' blue balls. Two are drawn without replacement. Find the chance both are red as a percentage to two decimal places.',Number(probability.toFixed(2)),'Multiply '+red+'/'+total+' by '+(red-1)+'/'+(total-1)+' and convert to percent.']
 ];
}
// Cross-check each template with the defining equation, independently of
// option order and the simplified answer used to construct the distractors.
function verify(i,n,v){
 const k=n+2,r=2+n%7,t=r+3+n;
 const expected=[
   50*n*.2,(3*n+12)/3,5*n*2/5,(25+n)*n/n,100*n*.05*2,n+6+3,
   n*60+15,(8+n%17)*n/n*5,2*(n+n),Math.floor(3*n/3),
   80*n/.8,5*n/1.25,2/(1/(3*n)+1/(6*n)),n*3*k/(3*n),1+4*n/2,
   100*n/(n+100-n),n+(n+5)-1,1/(2/(2*n)),n+12+8,100*(2*(10+n))/200,
   100*n*1.2*.8,1/(1/(3*n)+1/(6*n)),100*n*(1.1**2-1),k*(k-1)/2,
   n*(6-Math.abs(7-(n%10+2))),6*n+5*n-(10*n-n),72/3.6*(3*n-n),
   16*n/16+16*n/8,42*(n+1)-40*n,100*(r/t)*((r-1)/(t-1))
 ][i];
 return Math.abs(expected-v)<=(i===29 ? 0.00500001 : 1e-8);
}

// A bounded history keeps consecutive attempts distinct even when randomness repeats.
export function aptitude(recent=[]){
 const seen=new Set(recent);
 const items=Array.from({length:30},(_,i)=>{
   const seed=Math.floor(Math.random()*70);
   for(let offset=0;offset<70;offset++){
     const n=3+(seed+offset)%70;
     const [prompt,value,why]=questions(n)[i];
     if(seen.has(prompt))continue;
     if(!Number.isFinite(value)||value<=0||!why||!verify(i,n,value))throw Error('Invalid aptitude key');
     const step=Math.max(1,Math.floor(value/10));
     const offsetBelow=Math.min(Math.floor(Math.random()*4),Math.ceil(value/step)-1);
     const format=v=>i===29?v.toFixed(2):String(v);
     const options=Array.from({length:4},(_,j)=>format(value+(j-offsetBelow)*step));
     const answer=format(value);
     if(new Set(options).size!==4||!options.includes(answer)||Number(answer)!==value)throw Error('Invalid aptitude options');
     seen.add(prompt);
     return {prompt,level:levels[Math.floor(i/10)],options:shuffle(options),answer,why};
   }
   throw Error('No fresh aptitude variant');
 });
 return levels.flatMap(level=>shuffle(items.filter(q=>q.level===level)));
}
function shuffle(values){
 for(let j=values.length-1;j>0;j--){
   const k=Math.floor(Math.random()*(j+1));
   [values[j],values[k]]=[values[k],values[j]];
 }
 return values;
}
